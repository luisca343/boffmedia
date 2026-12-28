import { type Locator, type Page } from "@playwright/test"
import { waitForHydration } from "../../helpers/hydration"
import { BasePage } from "../base.page"

export class ToolsPage extends BasePage {
  readonly main: Locator
  readonly heading: Locator
  readonly searchInput: Locator
  readonly resultsHeading: Locator
  readonly noResultsHeading: Locator
  readonly clearSearchButton: Locator

  constructor(page: Page) {
    super(page)
    this.main = page.getByRole("main")
    this.heading = page.getByRole("heading", { level: 1, name: "Caja de herramientas" })
    this.searchInput = page.getByRole("textbox", { name: "Buscar herramienta" })
    this.resultsHeading = this.main.getByRole("heading", { name: /^Resultados/ })
    this.noResultsHeading = this.main.getByRole("heading", { name: "Sin resultados" })
    // By its text: the field's own clear button carries the same accessible name.
    this.clearSearchButton = this.main.locator("button").filter({ hasText: "Limpiar búsqueda" })
  }

  /** The section title of one game in the hub. */
  gameHeading(name: string): Locator {
    return this.main.getByRole("heading", { level: 2, name, exact: true })
  }

  async goto() {
    await this.page.goto("/herramientas")
    await waitForHydration(this.searchInput)
  }
}
