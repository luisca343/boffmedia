import fs from "fs"
import { test, expect, type Page } from "@playwright/test"
import { waitForHydration } from "../../helpers/hydration"

/**
 * The /styles/components showcase as a regression surface for @boffmedia/ui.
 *
 * Two kinds of check, on purpose:
 *
 *  - FOCUS AUDIT (runs everywhere). Tabs through every control in a chapter and
 *    fails on any that shows no visible change when focused. A `clip-path` clips
 *    the outline too, so a cut shape with only `focus-visible:outline` passes a
 *    code review and is invisible on screen; this catches that by measuring
 *    computed styles, not by reading class names.
 *
 *  - SCREENSHOTS (per platform). One baseline per section and theme. Font
 *    rendering differs by OS, so a baseline only means something on the platform
 *    that recorded it. In CI a missing baseline SKIPS with the command to record
 *    one, instead of failing on a picture that was never taken.
 *
 * Record or refresh baselines (dev server running):
 *   (repo root, PowerShell)
 *   $env:BASE_URL="http://localhost:3000"; pnpm --filter web exec playwright test design-system --project=chromium --workers=1 --update-snapshots
 *   Drop --update-snapshots to check against the baselines. From the root, a bare
 *   `npx playwright test` finds no config and reports project "chromium" not found.
 *
 * The 28 screenshot baselines are stale until the owner re-records them: the showcase now prints a states panel
 * (a Sample titled Estados) per section and folds the usage sentence into the lead, so every section image
 * changed. The focus audit skips the live cell of the states panel (data-states-probe).
 *
 * Pin BASE_URL to the local server: playwright.config.ts loads .env.development.local,
 * whose BASE_URL may point at the deployed dev site (ficuslab.es). Baselines must be
 * taken from the working tree, not from whatever happens to be deployed there.
 */

const SHOWCASE = "/styles/components"

/** Sections with no live data, timers or random demo values, so a pixel diff
 *  means the design system changed and nothing else. */
const SNAPSHOT_SECTIONS = ["color", "tipografia", "geometria", "escalas", "elevacion", "controles", "foco", "botones", "formularios", "estados"]

/** One section per chapter whose controls the focus audit walks. */
const FOCUS_CHAPTERS = [
  { chapter: "Bases", via: "foco" },
  { chapter: "Primitivas", via: "botones" },
  { chapter: "Patrones", via: "estados" },
]

const NO_MOTION = `*,*::before,*::after{transition:none!important;animation-play-state:paused!important;caret-color:transparent!important}`

async function openSection(page: Page, id: string, theme: "dark" | "light" = "dark") {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme })
  await page.goto(`${SHOWCASE}#${id}`, { waitUntil: "domcontentloaded" })
  const section = page.locator(`section#${id}`)
  await expect(section, `section #${id} never rendered — is it still in CHAPTERS?`).toBeVisible({ timeout: 20_000 })
  await waitForHydration(section)
  await page.addStyleTag({ content: NO_MOTION })
  await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme)
  await page.evaluate(() => document.fonts.ready)
  return section
}

test.describe("design system · screenshots", () => {
  test.use({ viewport: { width: 1280, height: 900 } })
  // The dev server compiles the showcase on first hit and runs single-CPU; parallel
  // page loads time out. Run this file with --workers=1.
  test.describe.configure({ timeout: 90_000 })

  for (const id of SNAPSHOT_SECTIONS) {
    for (const theme of ["dark", "light"] as const) {
      test(`${id} · ${theme}`, async ({ page }, testInfo) => {
        const name = `${id}-${theme}.png`
        test.skip(
          !!process.env.CI && !fs.existsSync(testInfo.snapshotPath(name)),
          `no ${process.platform} baseline for ${name} — record it with --update-snapshots on this platform`,
        )
        const section = await openSection(page, id, theme)
        await section.scrollIntoViewIfNeeded()
        await expect(section).toHaveScreenshot(name, { animations: "disabled", maxDiffPixelRatio: 0.002 })
      })
    }
  }
})

test.describe("design system · focused recipes", () => {
  test.use({ viewport: { width: 1280, height: 900 } })
  test.describe.configure({ timeout: 90_000 })

  // The four focus recipes as they look focused — the reference the Foco section
  // describes. Focus comes from the keyboard, so :focus-visible applies.
  for (const recipe of ["ring", "inset", "edge", "cut"] as const) {
    for (const theme of ["dark", "light"] as const) {
      test(`${recipe} · ${theme}`, async ({ page }, testInfo) => {
        const name = `focus-${recipe}-${theme}.png`
        test.skip(
          !!process.env.CI && !fs.existsSync(testInfo.snapshotPath(name)),
          `no ${process.platform} baseline for ${name} — record it with --update-snapshots on this platform`,
        )
        const section = await openSection(page, "foco", theme)
        await section.locator("h2").click()
        const target = section.locator(`[data-focus-specimen="${recipe}"]`)
        for (let i = 0; i < 20 && !(await target.evaluate((el) => el === document.activeElement)); i++) {
          await page.keyboard.press("Tab")
        }
        await expect(target).toBeFocused()
        // The row (rule + specimens), with room around it for an outline offset.
        const row = target.locator("xpath=ancestor::div[contains(@class,'sm:grid-cols-[15rem_1fr]')]")
        await expect(row).toHaveScreenshot(name, { animations: "disabled", maxDiffPixelRatio: 0.002 })
      })
    }
  }
})

interface FocusStyle {
  outline: string
  shadow: string
  border: string
  cutW: string
  cutLine: string
  bg: string
  color: string
  clipped: boolean
}

test.describe("design system · focus audit", () => {
  test.use({ viewport: { width: 1280, height: 900 } })
  test.describe.configure({ timeout: 90_000 })

  for (const { chapter, via } of FOCUS_CHAPTERS) {
    test(`every control in ${chapter} shows focus`, async ({ page }) => {
      await openSection(page, via)
      const catalog = page.locator("[data-sc3-catalog]")

      // Tag every tabbable control and record how it looks unfocused.
      const count = await catalog.evaluate((root) => {
        const sel = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
        const els = [...root.querySelectorAll<HTMLElement>(sel)].filter((el) => (el.offsetParent !== null || el.getClientRects().length > 0) && !el.closest('[data-states-probe]'))
        els.forEach((el, i) => el.setAttribute("data-fa", String(i)))
        return els.length
      })
      expect(count, `no focusable controls found in ${chapter}`).toBeGreaterThan(5)

      const read = (sel: string) =>
        page.locator(sel).evaluate((el): FocusStyle => {
          const s = getComputedStyle(el)
          return {
            outline: s.outlineStyle === "none" || s.outlineWidth === "0px" ? "none" : `${s.outlineStyle} ${s.outlineWidth} ${s.outlineColor}`,
            shadow: s.boxShadow,
            border: `${s.borderTopColor} ${s.borderRightColor} ${s.borderBottomColor} ${s.borderLeftColor}`,
            cutW: s.getPropertyValue("--cut-w").trim(),
            cutLine: s.getPropertyValue("--cut-line").trim(),
            bg: s.backgroundColor,
            color: s.color,
            clipped: s.clipPath !== "none",
          }
        })

      const before: FocusStyle[] = []
      for (let i = 0; i < count; i++) before.push(await read(`[data-fa="${i}"]`))

      // Start the sequential focus point at the top of the catalog, then Tab
      // through it — keyboard focus, so :focus-visible applies.
      await page.locator("[data-sc3-catalog] section").first().locator("h2").click()
      const invisible: string[] = []
      const seen = new Set<number>()
      for (let step = 0; step < count + 20; step++) {
        await page.keyboard.press("Tab")
        const idx = await page.evaluate(() => {
          const a = document.activeElement as HTMLElement | null
          if (!a || !a.closest("[data-sc3-catalog]")) return -2
          return Number(a.getAttribute("data-fa") ?? -1)
        })
        if (idx === -2) break // left the catalog
        if (idx < 0 || seen.has(idx)) continue
        seen.add(idx)
        const after = await read(`[data-fa="${idx}"]`)
        const b = before[idx]
        const changed = (Object.keys(b) as (keyof FocusStyle)[]).filter((k) => k !== "clipped" && b[k] !== after[k])
        const onlyOutline = changed.length === 1 && changed[0] === "outline"
        if (changed.length === 0 || (onlyOutline && after.clipped)) {
          const label = await page.locator(`[data-fa="${idx}"]`).evaluate((el) => {
            const sec = el.closest("section")?.id ?? "?"
            const text = (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40)
            return `#${sec} ${el.tagName.toLowerCase()} "${text}"`
          })
          invisible.push(`${label}${onlyOutline ? " (outline under clip-path)" : " (no change)"}`)
        }
      }

      expect(seen.size, `Tab reached only ${seen.size} of ${count} controls in ${chapter}`).toBeGreaterThan(count * 0.8)
      expect(invisible, `controls with no visible focus in ${chapter}`).toEqual([])
    })
  }
})
