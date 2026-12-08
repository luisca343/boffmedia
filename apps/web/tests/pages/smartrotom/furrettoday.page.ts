import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export class FurretTodayPage extends BasePage {
  readonly contentsHeading: Locator
  readonly top5Heading: Locator
  readonly emptyIssueHeading: Locator
  readonly shareButton: Locator
  readonly shareDialog: Locator
  readonly commentField: Locator
  readonly commentSubmit: Locator
  readonly commentError: Locator

  constructor(page: Page) {
    super(page)
    this.contentsHeading = page.getByRole("heading", { name: "EN ESTE NÚMERO" })
    this.top5Heading = page.getByRole("heading", { name: "TOP 5" })
    this.emptyIssueHeading = page.getByRole("heading", { name: "SIN NÚMERO" })
    // The breadcrumb button; the sidebar one is «Compartir este artículo».
    this.shareButton = page.getByRole("button", { name: "Compartir", exact: true })
    this.shareDialog = page.getByRole("dialog")
    this.commentField = page.getByLabel("Tu comentario")
    this.commentSubmit = page.getByRole("button", { name: "Publicar", exact: true })
    this.commentError = page.getByRole("alert").filter({ hasText: "Escribe un comentario" })
  }

  async goto() {
    await this.page.goto("/smartrotom/furrettoday")
  }

  async gotoArticle(id: number) {
    await this.page.goto(`/smartrotom/furrettoday/leer/${id}`)
  }

  /** The cover lead (or any article headline) by its full title. */
  headline(title: string) {
    return this.page.getByRole("heading", { name: title }).first()
  }
}
