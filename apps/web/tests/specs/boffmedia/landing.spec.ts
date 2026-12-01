import { test, expect } from "../../fixtures"

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("Landing page", () => {
  test.beforeEach(async ({ landingPage }) => {
    await landingPage.goto()
  })

  test("hero title and description are visible", { tag: "@smoke" }, async ({ landingPage }) => {
    await expect(landingPage.heroTitle).toBeVisible()
    await expect(landingPage.heroDescription).toBeVisible()
  })

  test("hero image is visible on desktop viewport", async ({ landingPage }) => {
    await expect(landingPage.heroImage).toBeVisible()
  })

  test("Explore Games CTA navigates to /juegos", async ({ landingPage, page }) => {
    await landingPage.exploreGamesLink.click()
    await page.waitForURL("**/juegos", { timeout: 10_000 })
  })

  test("Join the Community CTA navigates to /community", async ({ landingPage, page }) => {
    await landingPage.joinCommunityLink.click()
    await page.waitForURL("**/community", { timeout: 10_000 })
  })

  test("featured games section heading is visible", async ({ landingPage }) => {
    await expect(landingPage.featuredSectionHeading).toBeVisible()
  })
})

test.describe("Localized client navigation", () => {
  test.use({ locale: "es-ES" })

  test("loads the download catalog when navigating from the landing page", async ({ landingPage, page }) => {
    await landingPage.goto()
    await page.evaluate(() => { document.documentElement.dataset.routeNavigation = "landing" })
    await page.locator('a[href="/app"]:visible').first().click()

    await expect(page.getByRole("heading", { name: "Descarga la app", exact: true })).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-route-navigation", "landing")
  })
})
