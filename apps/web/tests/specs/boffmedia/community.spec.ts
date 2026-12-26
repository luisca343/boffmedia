import { test, expect } from "../../fixtures"
import { mockApi, apiFail, apiOk } from "../../helpers/api"

test.use({ storageState: { cookies: [], origins: [] } })

const events = [
  { id: 1, title: "Torneo de Minecraft", description: "", status: "upcoming", startDate: "2099-06-01T00:00:00.000Z" },
  { id: 2, title: "Liga terminada", description: "", status: "completed", startDate: "2025-06-01T00:00:00.000Z" },
]

const players = [
  { userId: 1, nickname: "AshKetchum", totalPoints: 1500, medalCount: 5, achievementCount: 12 },
  { userId: 2, nickname: "MistyWater", totalPoints: 1200, medalCount: 3, achievementCount: 8 },
]

test.describe("Community page", () => {
  test("shows the Discord banner and a door to every section", { tag: "@smoke" }, async ({ communityPage, page }) => {
    await mockApi(page, "/events", apiOk(events))
    await mockApi(page, "/events/leaderboards", apiOk(players))
    await communityPage.goto()

    await expect(communityPage.heading).toBeVisible()
    await expect(communityPage.discordLink).toBeVisible()
    for (const [name, href] of [["Eventos", "/eventos"], ["Torneos", "/torneos"], ["Foro", "/foro"], ["Logros", "/logros"]]) {
      await expect(communityPage.door(name)).toHaveAttribute("href", href)
    }
  })

  test("lists the open events and the best players", async ({ communityPage, page }) => {
    await mockApi(page, "/events", apiOk(events))
    await mockApi(page, "/events/leaderboards", apiOk(players))
    await communityPage.goto()

    await expect(communityPage.main.getByRole("heading", { name: "Torneo de Minecraft" })).toBeVisible()
    await expect(communityPage.main.getByText("Liga terminada")).toHaveCount(0)
    await expect(communityPage.main.getByText("AshKetchum")).toBeVisible()
    await expect(communityPage.main.getByText("MistyWater")).toBeVisible()
  })

  test("a failed read says so in its own panel and leaves the other one alone", async ({ communityPage, page }) => {
    await mockApi(page, "/events", apiFail(400), 400)
    await mockApi(page, "/events/leaderboards", apiOk(players))
    await communityPage.goto()

    await expect(communityPage.main.getByRole("heading", { name: "No se han podido cargar los eventos" })).toBeVisible()
    await expect(communityPage.main.getByText("AshKetchum")).toBeVisible()
  })
})
