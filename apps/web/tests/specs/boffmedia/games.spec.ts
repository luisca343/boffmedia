import { test, expect } from "../../fixtures"
import { mockApi, apiOk } from "../../helpers/api"

test.use({ storageState: { cookies: [], origins: [] } })

const mockGame = {
  id: 1,
  title: "Minecraft",
  description: "El juego de construcción más popular",
  deletedAt: null,
  icon: null,
  createdAt: "2026-01-01T00:00:00.000Z",
}

test.describe("Games page — with games", () => {
  test.beforeEach(async ({ gamesPage, page }) => {
    await mockApi(page, "/events/games", apiOk([mockGame]))
    await gamesPage.goto()
  })

  test("heading and search are visible", { tag: "@smoke" }, async ({ gamesPage }) => {
    await expect(gamesPage.heading).toBeVisible()
    await expect(gamesPage.searchInput).toBeVisible()
  })

  test("renders each game from the API, linked to its page", async ({ gamesPage, page }) => {
    await expect(gamesPage.gameTitles).toHaveText(["Minecraft"])
    await expect(page.locator('a[href="/juegos/1"]')).toContainText("El juego de construcción más popular")
  })
})

test.describe("Games page — empty state", () => {
  test("shows empty state when no games exist", async ({ gamesPage, page }) => {
    await mockApi(page, "/events/games", apiOk([]))
    await gamesPage.goto()
    await expect(gamesPage.emptyMessage).toBeVisible()
  })
})
