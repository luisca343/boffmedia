import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

/**
 * Starbank "Cartera". Locators use the stable landmarks of the screens (the Inicio hero,
 * the #sb-bandeja section, the Enviar search box) rather than layout classes.
 */
export class StarbankPage extends BasePage {
  readonly inicioHero: Locator
  readonly bandeja: Locator
  readonly payFineButton: Locator
  readonly searchPlayer: Locator
  readonly amountInput: Locator
  readonly sendConfirmButton: Locator

  constructor(page: Page) {
    super(page)
    this.inicioHero = page.getByRole("region", { name: "Inicio" })
    this.bandeja = page.locator("#sb-bandeja")
    this.payFineButton = this.bandeja.getByRole("button", { name: "Pagar multa" })
    this.searchPlayer = page.getByLabel("Buscar jugador").first()
    this.amountInput = page.locator("#sb-amt")
    this.sendConfirmButton = page.getByRole("button", { name: /^Enviar \d/ })
  }

  async goto() {
    await this.page.goto("/smartrotom/starbank")
  }

  async gotoEnviar() {
    await this.page.goto("/smartrotom/starbank/enviar")
  }

  /** The confirm button of the Bandeja's fine step, e.g. "Pagar 250 ₽". */
  fineConfirmButton() {
    return this.bandeja.getByRole("button", { name: /^Pagar \d/ })
  }
}

/** Matches a whole-number amount whatever thousands separator the formatter uses. */
export function amountPattern(value: number): RegExp {
  const digits = String(value).replace(/\B(?=(\d{3})+(?!\d))/g, "[\\s\\u00a0\\u2009\\u202f.,]?")
  return new RegExp(digits)
}
