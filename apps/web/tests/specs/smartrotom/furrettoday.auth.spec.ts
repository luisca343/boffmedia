import { test, expect } from "../../fixtures"
import { mockGet, apiOk } from "../../helpers/api"

// Pinned to the local app: this spec covers uncommitted work, and the API calls
// it cares about are mocked below, so it must never run against a deployed site.
test.use({ baseURL: "http://localhost:3000", locale: "es-ES" })

const NEWS_URL = "https://api.ficuslab.es/smartrotom/documents/news"

// The OLD response shape on purpose (SC-35): no issue, no cover figure, no
// exclusive flag, a legacy free-text category. Portada must render it with defaults.
const mockArticle = {
  id: 1,
  title: "Gran Torneo de Pixelmon",
  subtitle: "El evento del año ha llegado",
  category: "Events",
  subcategory: "tournaments",
  published: 1,
  featured: 1,
  content: "El gran torneo de Pixelmon ha comenzado. No te lo pierdas.",
  buttonText: "¡Leer la noticia completa!",
  imageUrl: null,
  createdAt: "2026-05-01T00:00:00.000Z",
  updatedAt: "2026-05-01T00:00:00.000Z",
}

const extraArticles = [2, 3, 4, 5].map((id) => ({ ...mockArticle, id, title: `Noticia ${id}`, featured: 0 }))

test.describe("FurretToday — with news (old response shape)", () => {
  test.beforeEach(async ({ furretTodayPage, page }) => {
    await mockGet(page, NEWS_URL, apiOk({ featured: mockArticle, news: [mockArticle, ...extraArticles] }))
    await furretTodayPage.goto()
  })

  test("the featured article leads the cover", { tag: "@smoke" }, async ({ furretTodayPage }) => {
    await expect(furretTodayPage.headline("Gran Torneo de Pixelmon")).toBeVisible()
  })

  test("«En este número» and the Top 5 render with defaults for the new fields", async ({ furretTodayPage }) => {
    await expect(furretTodayPage.contentsHeading).toBeVisible()
    await expect(furretTodayPage.top5Heading).toBeVisible()
  })
})

test.describe("FurretToday — no news", () => {
  test.beforeEach(async ({ furretTodayPage, page }) => {
    await mockGet(page, NEWS_URL, apiOk({ featured: null, news: [] }))
    await furretTodayPage.goto()
  })

  test("shows the empty state when nothing is published", async ({ furretTodayPage }) => {
    await expect(furretTodayPage.emptyIssueHeading).toBeVisible()
  })
})

test.describe("FurretToday — article", () => {
  test.beforeEach(async ({ furretTodayPage, page }) => {
    await mockGet(page, NEWS_URL, apiOk({ featured: mockArticle, news: [mockArticle, ...extraArticles] }))
    await mockGet(page, `${NEWS_URL}/1`, apiOk(mockArticle))
    await mockGet(page, `${NEWS_URL}/1/comments`, apiOk([]))
    await furretTodayPage.gotoArticle(1)
  })

  test("Escape closes the share sheet and returns focus to its button", async ({ furretTodayPage }) => {
    await furretTodayPage.shareButton.click()
    await expect(furretTodayPage.shareDialog).toBeVisible()
    await furretTodayPage.page.keyboard.press("Escape")
    await expect(furretTodayPage.shareDialog).toBeHidden()
    await expect(furretTodayPage.shareButton).toBeFocused()
  })

  test("an empty comment shows an inline error and sends nothing", async ({ furretTodayPage, page }) => {
    // Commenting needs a session linked to a Minecraft uuid; without one the form
    // is visible but disabled, and this scenario does not apply.
    await expect(furretTodayPage.commentSubmit).toBeVisible()
    test.skip(await furretTodayPage.commentSubmit.isDisabled(), "the test account has no linked Minecraft uuid")

    let posted = false
    await page.route(`${NEWS_URL}/1/comments`, (route) => {
      if (route.request().method() === "POST") posted = true
      return route.fallback()
    })

    await furretTodayPage.commentSubmit.click()
    await expect(furretTodayPage.commentError).toBeVisible()
    await expect(furretTodayPage.commentField).toHaveAttribute("aria-invalid", "true")
    await expect(furretTodayPage.commentField).toBeFocused()
    expect(posted).toBe(false)
  })
})
