import { type Page } from "@playwright/test"
import { test, expect } from "../../fixtures"
import { mockApi, apiFail, apiOk } from "../../helpers/api"

test.use({ storageState: { cookies: [], origins: [] } })

const EVENT_ID = 1

const mockEvent = {
  id: EVENT_ID,
  title: "Torneo de Minecraft",
  description: "Un emocionante torneo de Minecraft",
  status: "upcoming",
  startDate: "2099-06-01T00:00:00.000Z",
  endDate: "2099-06-07T00:00:00.000Z",
  gameId: 1,
  gameName: "Minecraft",
  participantCount: 12,
}

const mockAchievement = {
  id: 1,
  name: "Primera Victoria",
  description: "Gana tu primer evento",
  points: 100,
  itemType: "achievement",
  rarity: "bronze",
  maxProgress: 1,
  hidden: false,
}

const mockLeaderboardEntry = {
  userId: 1,
  nickname: "AshKetchum",
  totalPoints: 100,
  medalCount: 1,
  achievementCount: 1,
}

async function mockEventApi(page: Page, { event = {}, achievements = [], leaderboard = [] }: {
  event?: Partial<typeof mockEvent>
  achievements?: unknown[]
  leaderboard?: unknown[]
}) {
  await mockApi(page, `/events/event/${EVENT_ID}`, apiOk({ ...mockEvent, ...event }))
  await mockApi(page, `/events/${EVENT_ID}/achievements`, apiOk(achievements))
  await mockApi(page, `/events/${EVENT_ID}/leaderboard`, apiOk(leaderboard))
  await mockApi(page, "/tournaments", apiOk([]))
}

test.describe("Event detail page — with data", () => {
  test.beforeEach(async ({ eventDetailPage, page }) => {
    await mockEventApi(page, { achievements: [mockAchievement], leaderboard: [mockLeaderboardEntry] })
    await eventDetailPage.goto(EVENT_ID)
  })

  test("shows event title as page heading", { tag: "@smoke" }, async ({ eventDetailPage }) => {
    await expect(eventDetailPage.eventTitle).toHaveText("Torneo de Minecraft")
    await expect(eventDetailPage.main.getByText("Un emocionante torneo de Minecraft").first()).toBeVisible()
  })

  test("back link leads to the events list", async ({ eventDetailPage }) => {
    await expect(eventDetailPage.backLink).toHaveAttribute("href", "/eventos")
  })

  test("a visitor sees the participant count and is asked to sign in to join", async ({ eventDetailPage }) => {
    await expect(eventDetailPage.main.getByText("12 participantes")).toBeVisible()
    await expect(eventDetailPage.main.getByRole("link", { name: "Entrar para participar" })).toHaveAttribute("href", "/entrar")
  })

  test("lists the event's achievements", async ({ eventDetailPage }) => {
    await expect(eventDetailPage.achievementsHeading).toBeVisible()
    await expect(eventDetailPage.main.getByText("Primera Victoria")).toBeVisible()
  })

  test("lists the event's leaderboard", async ({ eventDetailPage }) => {
    await expect(eventDetailPage.leaderboardHeading).toBeVisible()
    await expect(eventDetailPage.main.getByText("AshKetchum")).toBeVisible()
  })
})

test.describe("Event detail page — nothing to show", () => {
  test("an event without participants, achievements or ranking says so", async ({ eventDetailPage, page }) => {
    await mockEventApi(page, { event: { participantCount: 0 } })
    await eventDetailPage.goto(EVENT_ID)

    await expect(eventDetailPage.main.getByText("Sin participantes")).toBeVisible()
    await expect(eventDetailPage.main.getByText("Este evento aún no tiene logros.")).toBeVisible()
    await expect(eventDetailPage.main.getByText("Todavía no hay clasificación.")).toBeVisible()
  })

  test("an event that does not exist gets the not-found state", async ({ eventDetailPage, page }) => {
    await mockApi(page, `/events/event/${EVENT_ID}`, apiFail(404), 404)
    await eventDetailPage.goto(EVENT_ID)

    await expect(eventDetailPage.notFoundHeading).toBeVisible()
  })
})
