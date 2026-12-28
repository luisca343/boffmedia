import { type Locator, type Page } from "@playwright/test"
import { waitForHydration } from "../../helpers/hydration"
import { BasePage } from "../base.page"

export class LeaderboardPage extends BasePage {
  readonly heading: Locator
  readonly searchInput: Locator
  /** The board's rows, best first, without the column header. */
  readonly rows: Locator
  readonly noResults: Locator

  constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { level: 1, name: "Clasificación global" })
    this.searchInput = page.getByPlaceholder("Buscar jugador…")
    this.rows = page
      .getByRole("table", { name: "Clasificación global" })
      .getByRole("row")
      .filter({ hasNot: page.getByRole("columnheader") })
    this.noResults = page.getByText("Ningún jugador coincide con tu búsqueda.")
  }

  sortButton(name: "Puntos" | "Medallas" | "Logros"): Locator {
    return this.page.getByRole("main").getByRole("button", { name, exact: true })
  }

  async goto() {
    await this.page.goto("/clasificacion")
    await waitForHydration(this.searchInput)
  }
}
