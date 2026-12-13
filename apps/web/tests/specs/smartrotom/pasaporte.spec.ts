import { expect, test } from "@playwright/test"
import { apiOk, mockGet } from "../../helpers/api"

const uuid = "aaaaaaaa-1111-4111-8111-aaaaaaaaaaaa"
const token = "passport-test-token"

test.use({ locale: "es-ES", viewport: { width: 1440, height: 810 } })

test("recovers the passport after a stale session, opens the book and reads the identity and the card", async ({ page }) => {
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

  // The closed cover shows the holder's name once the stale session has been refreshed.
  const book = page.getByRole("region", { name: "Pasaporte de Trainer" })
  await expect(book).toBeVisible()
  await expect(book.getByText("Trainer", { exact: true }).filter({ visible: true }).first()).toBeVisible()
  expect(refreshed).toBe(true)

  // Right arrow opens the book on the Índice; key 2 jumps to Identidad.
  const bar = book.getByRole("list", { name: "Capítulos" })
  await page.keyboard.press("ArrowRight")
  await expect(bar.getByRole("button", { name: "Índice" })).toHaveAttribute("aria-current", "true")
  await page.keyboard.press("2")
  await expect(bar.getByRole("button", { name: "Identidad" })).toHaveAttribute("aria-current", "true")

  // The portrait loads; the statistics failed (503), so the chapter says so and offers a retry.
  const portrait = page.getByAltText("Fotografía del titular").filter({ visible: true }).first()
  await expect(portrait).toHaveJSProperty("naturalWidth", 16)
  await expect(page.getByRole("alert").filter({ hasText: "No se ha podido leer este capítulo" })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole("button", { name: "Volver a intentar" })).toBeVisible()

  // The card is the right leaf of Identidad on a spread, and the next sheet on a narrower layout.
  const trainerId = page.getByText("TR-12345", { exact: true }).filter({ visible: true })
  if ((await trainerId.count()) === 0) await page.keyboard.press("ArrowRight")
  await expect(trainerId).toBeVisible()
})
