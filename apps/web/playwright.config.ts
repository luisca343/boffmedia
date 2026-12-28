import { defineConfig, devices } from "@playwright/test"
import fs from "fs"
import path from "path"
import { LOCAL_API } from "./tests/helpers/api"

// Load .env.development.local when present (CI injects vars directly, so we
// only set keys that aren't already in the environment).
const envFile = path.join(__dirname, ".env.development.local")
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, "utf-8").split("\n")) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith("#")) continue
    const eq = trimmed.indexOf("=")
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "")
    if (key && !(key in process.env)) process.env[key] = val
  }
}

/**
 * WHERE THE SUITE POINTS, and why the default is local.
 *
 * This used to read `process.env.BASE_URL ?? "https://ficuslab.es"` in two
 * places, and the two combined into a trap. `webServer` starts `pnpm dev` and
 * then waits for `url` to answer -- and with BASE_URL unset, `url` was
 * PRODUCTION, which answers immediately. So the readiness probe passed whether
 * or not the local server had started, and the whole suite ran against
 * production. Not only reads: `chromium:auth` signs in as TEST_USERNAME first,
 * and the PC specs drag real Pokemon between real boxes.
 *
 * Two rules follow, and they are the fix:
 *
 *   1. The default is LOCAL. Pointing a suite that mutates data at a deployed
 *      environment must be a deliberate act -- `BASE_URL=... npx playwright
 *      test` -- never what you get by forgetting to set a variable.
 *   2. A webServer starts ONLY when the target is local. Against a deployed
 *      environment there is nothing to start, and a readiness probe aimed at
 *      the remote host cannot tell you anything about a local process.
 *
 * An EMPTY BASE_URL counts as unset. GitHub expands a secret that does not exist
 * to "", and with `??` that empty string was a remote target: no server started
 * and there was no page to open.
 *
 * The banner prints the target on every run, because "which environment did
 * that green tick describe" is not a question a report should leave open.
 */
const LOCAL_TARGET = "http://localhost:3000"
const TARGET = process.env.BASE_URL || LOCAL_TARGET
// Anchored, and the host must END at a port, a path or the string's end --
// `https://localhost.evil.com` contains "localhost" and is not local.
const IS_LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/.test(TARGET)
const IS_CI = !!process.env.CI

/**
 * The public specs answer every API call themselves, so against a local server
 * their browser has no reason to leave the machine. Any other host fails to
 * resolve: a call somebody forgot to mock breaks its own test instead of
 * reaching a deployed API. `page.route` still answers for outside hosts, since
 * it runs before the lookup.
 */
const OFFLINE_ARGS = ["--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1"]

console.log(
  `[playwright] target ${TARGET} ` +
    (IS_LOCAL
      ? "(local -- starting `pnpm dev`)"
      : "(REMOTE -- no server is started, and the authenticated specs will sign in and WRITE there)"),
)

export default defineConfig({
  testDir: "./tests",
  // `next dev` compiles a route on its first visit, and a CI runner has two cores.
  timeout: IS_CI ? 90_000 : 30_000,
  expect: { timeout: IS_CI ? 15_000 : 5_000 },
  fullyParallel: true,
  forbidOnly: IS_CI,
  retries: IS_CI ? 2 : 0,
  workers: IS_CI ? 1 : undefined,
  reporter: IS_CI ? [["list"], ["github"], ["html", { open: "never" }]] : [["html", { open: "never" }]],
  use: {
    baseURL: TARGET,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    // Runs once to log in and save session to .auth/user.json.
    // Skips gracefully when TEST_USERNAME / TEST_PASSWORD are not set.
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
    },

    // Runs once to log in as a WINGULL2_ADMIN account and save session to .auth/admin.json.
    // Unlike `setup` it FAILS when the credentials are missing or the account lacks the
    // role — an admin suite that silently degrades to a non-admin session is the bug
    // this project exists to close.
    {
      name: "admin-setup",
      testMatch: /admin\.setup\.ts/,
    },

    // Public-page tests — no session, no account and no API: each spec mocks what
    // its page reads. This is the project CI runs (`test:public`). Playwright only
    // loads the spec files of the projects it was asked for, so the guards of the
    // `.auth` specs stay out of this run.
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // The specs assert Spanish copy, and the site follows Accept-Language.
        locale: "es-ES",
        launchOptions: { args: IS_LOCAL ? OFFLINE_ARGS : [] },
      },
      testIgnore: [/auth\.setup\.ts/, /admin\.setup\.ts/, /\.auth\.spec\.ts/, /\.admin\.spec\.ts/],
    },

    // Authenticated tests — depends on setup, session loaded from .auth/user.json
    {
      name: "chromium:auth",
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/user.json",
      },
      dependencies: ["setup"],
      testMatch: /.*\.auth\.spec\.ts/,
    },

    // Administración tests — require a session that actually carries WINGULL2_ADMIN.
    {
      name: "chromium:admin",
      use: {
        ...devices["Desktop Chrome"],
        storageState: ".auth/admin.json",
      },
      dependencies: ["admin-setup"],
      testMatch: /.*\.admin\.spec\.ts/,
    },
  ],
  // Undefined against a remote target: there is no local process to wait for,
  // and probing the remote host reports "ready" instantly while proving nothing.
  webServer: IS_LOCAL
    ? {
        command: "pnpm dev",
        url: TARGET,
        timeout: IS_CI ? 300_000 : 120_000,
        reuseExistingServer: !IS_CI,
        env: {
          ...process.env,
          NEXT_PUBLIC_API: process.env.NEXT_PUBLIC_API || LOCAL_API,
        },
      }
    : undefined,
})
