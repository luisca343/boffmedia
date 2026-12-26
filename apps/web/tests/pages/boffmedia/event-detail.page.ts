import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export class EventDetailPage extends BasePage {
  readonly main: Locator
  readonly eventTitle: Locator
  readonly backLink: Locator
  readonly achievementsHeading: Locator
  readonly leaderboardHeading: Locator
  readonly notFoundHeading: Locator

  constructor(page: Page) {
    super(page)
    this.main = page.getByRole("main")
    this.eventTitle = page.getByRole("heading", { level: 1 })
    this.backLink = this.main.getByRole("link", { name: "Eventos", exact: true })
    this.achievementsHeading = this.main.getByRole("heading", { name: "Logros", exact: true })
    this.leaderboardHeading = this.main.getByRole("heading", { name: "Clasificación", exact: true })
    this.notFoundHeading = page.getByRole("heading", { name: "Evento no encontrado" })
  }

  async goto(id: number = 1) {
    await this.page.goto(`/eventos/${id}`)
  }
}
