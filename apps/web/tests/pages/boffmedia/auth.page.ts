import { type Locator, type Page } from "@playwright/test"
import { waitForHydration } from "../../helpers/hydration"
import { BasePage } from "../base.page"

export class AuthPage extends BasePage {
  readonly heading: Locator
  readonly usernameInput: Locator
  readonly emailInput: Locator
  readonly passwordInput: Locator
  readonly confirmPasswordInput: Locator
  readonly submitButton: Locator

  constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { level: 1 })
    // By field name, like auth.setup.ts: labels and placeholders are translated.
    this.usernameInput = page.locator('input[name="username"]')
    this.emailInput = page.locator('input[name="email"]')
    this.passwordInput = page.locator('input[name="password"]')
    this.confirmPasswordInput = page.locator('input[name="confirmPassword"]')
    // The provider buttons are type="button".
    this.submitButton = page.locator('form button[type="submit"]')
  }

  async goto() {
    await this.page.goto("/entrar")
    await waitForHydration(this.submitButton)
  }

  async gotoRegister() {
    await this.page.goto("/entrar?mode=register")
    await waitForHydration(this.submitButton)
  }

  async submitLogin(username: string, password: string) {
    await this.usernameInput.fill(username)
    await this.passwordInput.fill(password)
    await this.submitButton.click()
  }

  async submitRegister(username: string, email: string, password: string, confirmPassword: string) {
    await this.usernameInput.fill(username)
    await this.emailInput.fill(email)
    await this.passwordInput.fill(password)
    await this.confirmPasswordInput.fill(confirmPassword)
    await this.submitButton.click()
  }
}
