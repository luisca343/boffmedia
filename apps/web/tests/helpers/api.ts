import { Page } from "@playwright/test"

/** Where the web looks for its API when nothing says otherwise. Nothing has to listen there. */
export const LOCAL_API = "http://127.0.0.1:3333"

export function apiOk<T>(data: T) {
  return { success: true, statusCode: 200, message: "ok", data }
}

/** The envelope the API sends with an error status. */
export function apiFail(statusCode: number, message = "mocked failure") {
  return { success: false, statusCode, message }
}

/**
 * Answers `path` (no host, no query) on whichever API this run's web was built
 * against. Matching the configured origin, and not a hostname written in the
 * spec, is what keeps a public spec independent of any deployed environment.
 */
export async function mockApi(page: Page, path: string, body: unknown, status = 200) {
  const base = new URL(process.env.NEXT_PUBLIC_API || LOCAL_API)
  const pathname = base.pathname.replace(/\/$/, "") + path
  await page.route(
    (url) => url.origin === base.origin && url.pathname === pathname,
    (route) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) }),
  )
}

export async function mockGet(page: Page, url: string, body: unknown) {
  await page.route(url, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) })
  )
}

export async function mockPost(page: Page, url: string, body: unknown) {
  await page.route(url, (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) })
  )
}

export async function mockPatch(page: Page, url: string, body: unknown) {
  await page.route(url, (route) => {
    if (route.request().method() === "PATCH") {
      route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) })
    } else {
      route.continue()
    }
  })
}
