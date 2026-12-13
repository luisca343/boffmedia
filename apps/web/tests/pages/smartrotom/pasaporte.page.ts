import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export class PasaportePage extends BasePage {
  /** The book's root: `<section role="region" aria-label="Pasaporte de <name>">`, `data-mode` carries the layout. */
  readonly bookRegion: Locator
  /** The bottom bar's nine chapter segments (a list, hidden on the phone layout). */
  readonly chapterBar: Locator

  constructor(page: Page) {
    super(page)
    this.bookRegion = page.getByRole("region", { name: /Pasaporte de/ })
    this.chapterBar = this.bookRegion.getByRole("list", { name: "Capítulos" })
  }

  /** One chapter's segment in the bar; the current one carries `aria-current="true"`. */
  chapterSegment(name: string | RegExp): Locator {
    return this.chapterBar.getByRole("button", { name })
  }

  async goto() {
    await this.page.goto("/smartrotom/pasaporte")
  }
}
