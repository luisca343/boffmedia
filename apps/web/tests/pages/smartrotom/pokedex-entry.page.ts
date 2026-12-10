import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export class PokedexEntryPage extends BasePage {
  readonly showcase: Locator
  readonly list: Locator
  readonly sectionNav: Locator
  readonly sectionHeadings: Locator
  readonly formsTray: Locator
  readonly seeAllForms: Locator
  readonly variantsDialog: Locator
  readonly notFoundMessage: Locator

  constructor(page: Page) {
    super(page)
    // The frame: list column or rail | showcase | pane. The showcase is the only region named for the chosen Pokémon.
    this.showcase = page.getByRole("region", { name: /Pokémon elegido|Chosen Pokémon/i })
    this.list = page.getByRole("complementary", { name: /Lista de Pokémon|Pokémon list/i })
    this.sectionNav = page.getByRole("navigation", { name: /Secciones de la entrada|Entry sections/i })
    this.sectionHeadings = page.locator("main h2, [id='info'] h2, section[id] > div > h2")
    this.formsTray = page.locator("[data-tray='form']")
    this.seeAllForms = this.formsTray.locator("[data-all]")
    this.variantsDialog = page.getByRole("dialog", { name: /Variantes|Variants/i })
    this.notFoundMessage = page.getByText(/Pokemon no encontrado|Pokémon no encontrado/i)
  }

  async goto(dex: number = 201) {
    await this.page.goto(`/smartrotom/pokedex/entrada/${dex}`)
  }
}
