import { test, expect } from "../../fixtures"
import { mockApi, apiOk } from "../../helpers/api"

test.use({ storageState: { cookies: [], origins: [] } })

// Each metric has a different leader, so a sort that does nothing cannot pass.
const mockPlayers = [
  { userId: 1, nickname: "AshKetchum", totalPoints: 1500, medalCount: 2, achievementCount: 6 },
  { userId: 2, nickname: "MistyWater", totalPoints: 1200, medalCount: 5, achievementCount: 8 },
  { userId: 3, nickname: "BrockRock", totalPoints: 900, medalCount: 3, achievementCount: 12 },
]

test.describe("Leaderboard page", () => {
  test.beforeEach(async ({ leaderboardPage, page }) => {
    await mockApi(page, "/events/leaderboards", apiOk(mockPlayers))
    await leaderboardPage.goto()
  })

  test("heading, search and sort controls are visible", { tag: "@smoke" }, async ({ leaderboardPage }) => {
    await expect(leaderboardPage.heading).toBeVisible()
    await expect(leaderboardPage.searchInput).toBeVisible()
    await expect(leaderboardPage.sortButton("Puntos")).toHaveAttribute("aria-pressed", "true")
    await expect(leaderboardPage.sortButton("Medallas")).toBeVisible()
    await expect(leaderboardPage.sortButton("Logros")).toBeVisible()
  })

  test("ranks the players by points", async ({ leaderboardPage }) => {
    await expect(leaderboardPage.rows).toContainText(["AshKetchum", "MistyWater", "BrockRock"])
  })

  test("sorting by medals or achievements reorders the board", async ({ leaderboardPage }) => {
    await leaderboardPage.sortButton("Medallas").click()
    await expect(leaderboardPage.rows).toContainText(["MistyWater", "BrockRock", "AshKetchum"])
    await leaderboardPage.sortButton("Logros").click()
    await expect(leaderboardPage.rows).toContainText(["BrockRock", "MistyWater", "AshKetchum"])
  })

  test("search finds one player and says when there is none", async ({ leaderboardPage }) => {
    await leaderboardPage.searchInput.fill("misty")
    await expect(leaderboardPage.rows).toHaveCount(1)
    await expect(leaderboardPage.rows).toContainText(["MistyWater"])
    await leaderboardPage.searchInput.fill("xyznotfound123")
    await expect(leaderboardPage.noResults).toBeVisible()
  })
})
