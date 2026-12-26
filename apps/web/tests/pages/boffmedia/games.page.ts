import { type Locator, type Page } from "@playwright/test"
import { waitForHydration } from "../../helpers/hydration"
import { BasePage } from "../base.page"

export class GamesPage extends BasePage {
  readonly heading: Locator
  readonly searchInput: Locator
  readonly gameTitles: Locator
  readonly emptyMessage: Locator

  constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { level: 1, name: "Juegos" })
    this.searchInput = page.getByPlaceholder("Buscar juego…")
    this.gameTitles = page.locator('a[href^="/juegos/"]').getByRole("heading", { level: 3 })
    this.emptyMessage = page.getByText("Estamos preparando nuevos juegos. Vuelve pronto.")
  }

  async goto() {
    await this.page.goto("/juegos")
    await waitForHydration(this.searchInput)
  }
}
