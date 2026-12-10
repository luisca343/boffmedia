import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export class PokedexPage extends BasePage {
  readonly heading: Locator
  readonly band: Locator
  readonly bandNav: Locator
  readonly searchButton: Locator
  readonly searchBox: Locator
  readonly followingFilter: Locator

  constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { name: "Cerca de ti", level: 1 })
    this.band = page.locator("header.pk-band")
    this.bandNav = page.getByRole("navigation", { name: "Secciones de la Pokédex" })
    this.searchButton = this.band.getByRole("button", { name: "Buscar", exact: true })
    this.searchBox = page.getByRole("combobox", { name: /Buscar Pokémon/ })
    this.followingFilter = page.getByRole("button", { name: /^Siguiendo/ })
  }

  /** One of the five numbered keys of the band, by its visible name. */
  key(name: "Inicio" | "Pokémon" | "Hábitats" | "Consulta" | "Progreso"): Locator {
    return this.bandNav.getByRole("link", { name, exact: true })
  }

  /** A result of the Buscar palette. */
  result(name: string | RegExp): Locator {
    return this.page.getByRole("option", { name })
  }

  async goto() {
    await this.page.goto("/smartrotom/pokedex")
  }

  async search(term: string) {
    await this.searchButton.click()
    await this.searchBox.fill(term)
  }
}
