import { test, expect } from "../../fixtures"

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("Tools page", () => {
  test.beforeEach(async ({ toolsPage }) => {
    await toolsPage.goto()
  })

  test("heading and search are visible", { tag: "@smoke" }, async ({ toolsPage }) => {
    await expect(toolsPage.heading).toBeVisible()
    await expect(toolsPage.searchInput).toBeVisible()
  })

  for (const game of ["Pokémon", "Monster Hunter Wilds", "Minecraft", "Hytale", "Otras Herramientas"]) {
    test(`${game} has its section`, async ({ toolsPage }) => {
      await expect(toolsPage.gameHeading(game)).toBeVisible()
    })
  }

  test("search replaces the sections with the matching tools", async ({ toolsPage }) => {
    await toolsPage.searchInput.fill("hytale")
    await expect(toolsPage.resultsHeading).toBeVisible()
    await expect(toolsPage.main.locator('a[href^="/hytale"]').first()).toBeVisible()
    await expect(toolsPage.main.locator('a[href^="/mhwilds"]')).toHaveCount(0)
  })

  test("search with no match shows the empty state and can be cleared", async ({ toolsPage }) => {
    await toolsPage.searchInput.fill("xyznotfound123")
    await expect(toolsPage.noResultsHeading).toBeVisible()
    await toolsPage.clearSearchButton.click()
    await expect(toolsPage.gameHeading("Pokémon")).toBeVisible()
  })
})
