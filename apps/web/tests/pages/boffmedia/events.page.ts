import { type Locator, type Page } from "@playwright/test"
import { waitForHydration } from "../../helpers/hydration"
import { BasePage } from "../base.page"

export class EventsPage extends BasePage {
  readonly heading: Locator
  readonly searchInput: Locator
  readonly eventTitles: Locator
  readonly emptyMessage: Locator
  readonly errorHeading: Locator

  constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { level: 1, name: "Eventos" })
    this.searchInput = page.getByPlaceholder("Buscar evento…")
    this.eventTitles = page.locator('a[href^="/eventos/"]').getByRole("heading", { level: 3 })
    // The lead, not the title: "Sin eventos" is also the toolbar's count.
    this.emptyMessage = page.getByText("No hay eventos que coincidan con tu búsqueda.")
    this.errorHeading = page.getByRole("heading", { name: "Error al cargar los eventos" })
  }

  async goto() {
    await this.page.goto("/eventos")
    await waitForHydration(this.searchInput)
  }
}
