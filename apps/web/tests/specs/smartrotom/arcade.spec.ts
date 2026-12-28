import { expect, test, type Page } from "@playwright/test"
import { apiOk, mockGet } from "../../helpers/api"

const ARCADE = "/smartrotom/arcade"
const UUID = "00000000-0000-4000-8000-000000000001"
const TOKEN = "arcade-test-token"
const BOX = "trainer_box"
const reward = { day: 1, type: "lootbox", value: BOX, amount: 1 }
const prize = { id: "pixelmon:master_ball", name: "Master Ball", weight: 1 }

async function mockArcade(page: Page) {
  // SmartRotom shows its error screen instead of the app without this one.
  await mockGet(page, "**/smartrotom/pokemon/sprites/manifest", apiOk({ sprites: {} }))
  await page.route("**/api/auth/session", (route) => route.fulfill({ json: {
    user: { name: "Trainer", accessToken: TOKEN, smartRotomUser: { uuid: UUID, username: "Trainer" } },
  } }))

  let claimedToday = false
  let boxes = 3
  const streak = () => ({ currentDay: 1, totalDays: 7, totalClaims: Number(claimedToday), claimedToday })

  await page.route(/\/smartrotom\/arcade\/(banner|streak\/[^/]+|inventory\/[^/]+|lootbox\/(config|open))(\?.*)?$/, async (route) => {
    const path = new URL(route.request().url()).pathname.slice(ARCADE.length)
    const headers = {
      "access-control-allow-origin": "*",
      "access-control-allow-headers": "authorization, content-type",
      "access-control-allow-methods": "GET, POST, OPTIONS",
    }
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers })

    const reply = (data: unknown) => route.fulfill({ headers, json: { success: true, data } })
    switch (path) {
      case "/banner":
        return reply({ name: "Arcade", rewards: [reward] })
      case "/streak/claim":
        claimedToday = true
        return reply({ streak: streak(), reward })
      case `/streak/${UUID}`:
        return reply(streak())
      case `/inventory/${UUID}`:
        return reply({ items: [{ id: 1, itemId: BOX, amount: 3, used: 3 - boxes }] })
      case "/lootbox/config":
        return reply({ lootboxConfig: { boxes: [{ id: BOX, name: "Caja de prueba", theme: "blue", items: [prize] }] } })
      case "/lootbox/open":
        boxes--
        return reply({ item: prize })
      default:
        return route.abort()
    }
  })
}

test.use({ locale: "es-ES" })

for (const viewport of [{ width: 390, height: 640 }, { width: 1280, height: 600 }]) {
  test(`arcade content scrolls with the navigation in view at ${viewport.width}px`, async ({ page }) => {
    test.setTimeout(90_000)
    await page.setViewportSize(viewport)
    await mockArcade(page)
    await page.goto(ARCADE)

    const main = page.locator("#arcade-main")
    const nav = page.getByRole("navigation", { name: "Navegación del arcade" })
    await expect(page.locator("#arcade-claim")).toBeVisible()
    await expect(nav.getByRole("link", { name: "Ajustes" })).toBeInViewport()

    await main.hover()
    await page.mouse.wheel(0, 1000)
    await expect.poll(() => main.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
    await expect(nav.getByRole("link", { name: "Ajustes" })).toBeInViewport()
    await expect(page.getByRole("link", { name: /^Premio del día: 1 de 7/ })).toBeInViewport()

    await nav.getByRole("link", { name: "Ajustes" }).click()
    await expect(page).toHaveURL(`${ARCADE}/ajustes`, { timeout: 30_000 })
    await expect.poll(() => main.evaluate((element) => element.scrollTop)).toBe(0)
  })
}

test("claiming a daily reward and opening boxes sends the session token", async ({ page }) => {
  test.setTimeout(90_000)
  await mockArcade(page)
  await page.goto(ARCADE)

  const claimRequest = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/arcade/streak/claim"))
  await page.locator("#arcade-claim").click()
  const claim = await claimRequest
  expect(claim.headers().authorization).toBe(`Bearer ${TOKEN}`)
  expect(claim.postDataJSON()).toMatchObject({ uuid: UUID, server: expect.any(String) })

  await page.goto(`${ARCADE}/loot`)
  const openRequest = page.waitForRequest((request) => request.method() === "POST" && request.url().endsWith("/arcade/lootbox/open"))
  await page.getByRole("button", { name: "Abrir caja", exact: true }).click()
  const request = await openRequest
  expect(request.headers().authorization).toBe(`Bearer ${TOKEN}`)
  expect(request.postDataJSON()).toMatchObject({ uuid: UUID, boxId: BOX, server: expect.any(String) })
})
