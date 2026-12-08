import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export const EN_RUTA_PATH = "/smartrotom/misiones"
export const TABLON_PATH = "/smartrotom/misiones/tablon"

/** Misiones, SL1 information architecture: En ruta (index) + El Tablón (/tablon) + the letter. */
export class MisionesPage extends BasePage {
  readonly heading: Locator
  readonly enRutaHeading: Locator
  readonly tablonHeading: Locator
  readonly rail: Locator
  readonly searchInput: Locator
  readonly notOnBoardSlip: Locator
  readonly waypointButton: Locator

  constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { level: 1 })
    this.enRutaHeading = page.getByRole("heading", { level: 1, name: "En ruta" })
    this.tablonHeading = page.getByRole("heading", { level: 1, name: "El Tablón" })
    // sideRail.ariaLabel
    this.rail = page.getByRole("navigation", { name: "Secciones del Gremio de Exploradores" })
    this.searchInput = page.getByLabel("Buscar en el tablón")
    this.notOnBoardSlip = page.getByText("No está en el tablón")
    this.waypointButton = page.getByRole("button", { name: "Marcar en el minimapa" })
  }

  /** A rail sign by its label (sideRail.tabs.*.label). */
  railLink(label: string) {
    return this.rail.getByRole("link", { name: label, exact: true })
  }

  /** A paper on the board: a button whose accessible name starts with the quest's title. */
  questPaper(name: string) {
    return this.page.getByRole("button", { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) })
  }

  /** The open letter: a dialog named after the quest. */
  letter(name: string) {
    return this.page.getByRole("dialog", { name })
  }

  async gotoEnRuta() {
    await this.page.goto(EN_RUTA_PATH)
  }

  async gotoTablon(quest?: string) {
    await this.page.goto(quest == null ? TABLON_PATH : `${TABLON_PATH}?quest=${quest}`)
  }

  /** Kept for callers that still say `goto()`: the index route. */
  async goto() {
    await this.gotoEnRuta()
  }
}
