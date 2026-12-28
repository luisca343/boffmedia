import { test, expect } from "../../fixtures"

test.use({ storageState: { cookies: [], origins: [] } })

// Nothing is mocked here on purpose: the landing has to stand with the API down.

// A client navigation waits for the dev server to compile the page it opens.
const FIRST_VISIT = { timeout: 60_000 }

test.describe("Landing page", () => {
  test.beforeEach(async ({ landingPage }) => {
    await landingPage.goto()
  })

  test("hero title and lead are visible", { tag: "@smoke" }, async ({ landingPage }) => {
    await expect(landingPage.heroTitle).toContainText("juegas")
    await expect(landingPage.heroLead).toBeVisible()
  })

  test("the main call to action scrolls to the first stop", async ({ landingPage }) => {
    await expect(landingPage.firstStop).not.toBeInViewport({ ratio: 0.5 })
    await landingPage.playLink.click()
    await expect(landingPage.firstStop).toBeInViewport({ ratio: 0.5 })
  })

  test("every stop of the route has its title", async ({ landingPage }) => {
    for (const title of ["Elige tu partida", "SmartRotom", "Caja de herramientas", "Sube en el ranking", "Una comunidad viva"]) {
      await expect(landingPage.stopHeading(title)).toBeVisible()
    }
  })

  test("the navigation leads to the community page", async ({ page }) => {
    await page.locator('header a[href="/community"], nav a[href="/community"]').filter({ visible: true }).first().click()
    await expect(page).toHaveURL(/\/community$/, FIRST_VISIT)
    await expect(page.getByRole("heading", { level: 1, name: "Comunidad" })).toBeVisible()
  })

  test("loads the download catalog when navigating from the landing page", async ({ page }) => {
    await page.evaluate(() => { document.documentElement.dataset.routeNavigation = "landing" })
    await page.locator('a[href="/app"]:visible').first().click()

    await expect(page.getByRole("heading", { name: "Descarga la app", exact: true })).toBeVisible(FIRST_VISIT)
    await expect(page.locator("html")).toHaveAttribute("data-route-navigation", "landing")
  })
})
