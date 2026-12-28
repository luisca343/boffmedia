import { test, expect } from "../../fixtures"
import { mockApi, apiFail, apiOk } from "../../helpers/api"

test.use({ storageState: { cookies: [], origins: [] } })

const mockEvents = [
  {
    id: 1,
    title: "Torneo de Minecraft",
    description: "Compite en el mejor torneo de Minecraft",
    status: "upcoming",
    startDate: "2099-06-01T00:00:00.000Z",
    endDate: "2099-06-07T00:00:00.000Z",
    gameName: "Minecraft",
  },
  {
    id: 2,
    title: "Liga Pixelmon",
    description: "Combates por equipos",
    status: "active",
    startDate: "2026-01-01T00:00:00.000Z",
    endDate: "2099-02-01T00:00:00.000Z",
    gameName: "Pixelmon",
  },
]

test.describe("Events page — with events", () => {
  test.beforeEach(async ({ eventsPage, page }) => {
    await mockApi(page, "/events", apiOk(mockEvents))
    await eventsPage.goto()
  })

  test("heading and search are visible", { tag: "@smoke" }, async ({ eventsPage }) => {
    await expect(eventsPage.heading).toBeVisible()
    await expect(eventsPage.searchInput).toBeVisible()
  })

  test("lists the events from the API, the running one first", async ({ eventsPage }) => {
    await expect(eventsPage.eventTitles).toHaveText(["Liga Pixelmon", "Torneo de Minecraft"])
  })

  test("each event links to its own page", async ({ page }) => {
    await expect(page.locator('a[href="/eventos/1"]')).toContainText("Torneo de Minecraft")
  })

  test("search narrows the list and says when nothing matches", async ({ eventsPage }) => {
    await expect(eventsPage.eventTitles).toHaveCount(2)
    await eventsPage.searchInput.fill("pixelmon")
    await expect(eventsPage.eventTitles).toHaveText(["Liga Pixelmon"])
    await eventsPage.searchInput.fill("xyznotfound123")
    await expect(eventsPage.emptyMessage).toBeVisible()
  })
})

test.describe("Events page — nothing to list", () => {
  test("shows empty state when no events exist", async ({ eventsPage, page }) => {
    await mockApi(page, "/events", apiOk([]))
    await eventsPage.goto()
    await expect(eventsPage.emptyMessage).toBeVisible()
  })

  test("a failed load is an error, not an empty list", async ({ eventsPage, page }) => {
    await mockApi(page, "/events", apiFail(400), 400)
    await eventsPage.goto()
    await expect(eventsPage.errorHeading).toBeVisible()
    await expect(eventsPage.emptyMessage).toHaveCount(0)
  })
})
