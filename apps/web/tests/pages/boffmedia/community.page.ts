import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export class CommunityPage extends BasePage {
  readonly main: Locator
  readonly heading: Locator
  readonly discordLink: Locator

  constructor(page: Page) {
    super(page)
    this.main = page.getByRole("main")
    this.heading = page.getByRole("heading", { level: 1, name: "Comunidad" })
    this.discordLink = this.main.getByRole("link", { name: "Entrar al Discord" })
  }

  /** One of the shortcuts under the Discord banner. */
  door(name: string): Locator {
    return this.main.getByRole("link", { name, exact: true })
  }

  async goto() {
    await this.page.goto("/community")
  }
}
