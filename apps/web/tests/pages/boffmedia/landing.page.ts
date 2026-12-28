import { type Locator, type Page } from "@playwright/test"
import { waitForHydration } from "../../helpers/hydration"
import { BasePage } from "../base.page"

export class LandingPage extends BasePage {
  readonly hero: Locator
  readonly heroTitle: Locator
  readonly heroLead: Locator
  readonly playLink: Locator
  readonly firstStop: Locator

  constructor(page: Page) {
    super(page)
    this.hero = page.locator("#tv-hero")
    this.heroTitle = this.hero.getByRole("heading", { level: 1 })
    this.heroLead = this.hero.getByText("Servidores propios de Minecraft y Pokémon")
    this.playLink = this.hero.getByRole("link", { name: "Jugar Wingull 2" })
    this.firstStop = page.locator("#tv-cp1")
  }

  /** The title of one of the stops along the route. */
  stopHeading(name: string): Locator {
    return this.page.getByRole("main").getByRole("heading", { name, exact: true })
  }

  async goto() {
    await this.page.goto("/")
    await waitForHydration(this.playLink)
  }
}
