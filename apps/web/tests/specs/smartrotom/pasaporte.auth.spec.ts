import { test, expect } from "../../fixtures"
import { mockPost, apiOk, mockGet } from "../../helpers/api"

// Endpoints behind the Pasaporte book. The profile is a GET keyed by the signed-in uuid, so
// it is matched with a wildcard; the rest are POSTs and stay mocked as before.
const PLAYER_STATS_URL = "https://api.ficuslab.es/smartrotom/player/stats"
const WINGULL_TEAM_URL = "https://api.ficuslab.es/wingull/team"
const ACHIEVEMENTS_URL = "https://api.ficuslab.es/smartrotom/achievement/get-achievements"

const mockStats = {
  stats: {
    "minecraft:custom": {
      "minecraft:play_one_minute": 72000,
      "minecraft:deaths": 5,
      "minecraft:walk_one_cm": 500000,
      "minecraft:sprint_one_cm": 200000,
      "minecraft:horse_one_cm": 0,
      "minecraft:boat_one_cm": 0,
      "minecraft:swim_one_cm": 10000,
    },
    "minecraft:killed": {},
  },
}

test.describe("Pasaporte page", () => {
  test.beforeEach(async ({ pasaportePage, page }) => {
    await mockGet(page, "**/smartrotom/pasaporte/profile/*", apiOk({
      uuid: "bbbbbbbb-2222-4222-8222-bbbbbbbbbbbb", username: "Smoke Trainer", trainerId: "TR-00001", region: "Teras",
      memberSince: "2026-01-01T00:00:00Z", rank: 0, title: "Trainer", completionPct: 0,
    }))
    await mockPost(page, PLAYER_STATS_URL, apiOk(mockStats))
    await mockPost(page, WINGULL_TEAM_URL, apiOk([]))
    await mockPost(page, ACHIEVEMENTS_URL, apiOk([]))
    await pasaportePage.goto()
  })

  test("book renders its cover and the nine chapter segments", { tag: "@smoke" }, async ({ pasaportePage }) => {
    await expect(pasaportePage.bookRegion).toBeVisible()
    await expect(pasaportePage.bookRegion).toHaveAttribute("data-mode", /^(wide|narrow|compact|phone)$/)
    await expect(pasaportePage.bookRegion.getByRole("heading", { name: "Pasaporte", level: 1 })).toBeVisible()
    // The bar's list is hidden on the phone layout; every other layout shows all nine.
    if ((await pasaportePage.bookRegion.getAttribute("data-mode")) !== "phone") {
      await expect(pasaportePage.chapterBar.getByRole("button")).toHaveCount(9)
    }
  })
})
