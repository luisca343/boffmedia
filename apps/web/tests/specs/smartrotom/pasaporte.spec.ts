import { expect, test } from "@playwright/test"
import { apiOk, mockGet } from "../../helpers/api"

const uuid = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"
const token = "passport-test-token"

test.use({ locale: "es-ES" })

test("recovers the official card after a stale session and shows the portrait without statistics", async ({ page }) => {
  await mockGet(page, "**/smartrotom/pokemon/sprites/manifest", apiOk({ sprites: {} }))
  await mockGet(page, "**/api/auth/csrf", { csrfToken: "test-csrf" })
  let refreshed = false
  await page.route("**/api/auth/session*", (route) => {
    if (route.request().method() === "POST") refreshed = true
    return route.fulfill({
      json: {
        user: {
          id: 1, name: "Trainer", roles: [], smartRotomUser: { uuid, username: "Trainer" },
          accessToken: refreshed ? token : "stale-token",
        },
        expires: "2099-01-01T00:00:00Z",
      },
    })
  })
  await page.route(`**/smartrotom/pasaporte/profile/${uuid}`, async (route) => {
    const authenticated = route.request().headers().authorization === `Bearer ${token}`
    await route.fulfill({
      status: authenticated ? 200 : 404,
      json: authenticated ? apiOk({
        uuid, username: "Trainer", trainerId: "TR-12345", region: "Teras",
        memberSince: "2026-01-01T00:00:00Z", rank: 0, title: "Trainer", completionPct: 0,
      }) : { message: "Passport has not been issued" },
    })
  })
  await page.route("**/smartrotom/player/stats", (route) => route.fulfill({ status: 503 }))
  await page.route(`https://mc-heads.net/body/${uuid}/*`, (route) => route.abort())
  await page.route(`https://mc-heads.net/avatar/${uuid}/*`, (route) => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><rect width="16" height="16"/></svg>',
  }))

  await page.goto("/smartrotom/pasaporte")
  const chapters = page.getByRole("navigation", { name: "Capítulos" })
  await chapters.getByRole("button", { name: /Identidad/ }).click()
  const portrait = page.getByAltText("Fotografía del titular").filter({ visible: true }).first()
  await expect(portrait).toHaveJSProperty("naturalWidth", 16)
  await chapters.getByRole("button", { name: /Carné Oficial/ }).click()
  await expect(page.getByText("TR-12345", { exact: true }).filter({ visible: true })).toBeVisible()
  expect(refreshed).toBe(true)
})
