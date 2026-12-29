import { test, expect } from "../../fixtures"

test.use({ storageState: { cookies: [], origins: [] } })

// Same policy as the API: length, both cases, a digit and a symbol.
const VALID_PASSWORD = "Volt4ge!Trail"

test.describe("Credentials before hydration", () => {
  test.use({ javaScriptEnabled: false })

  test("does not submit credentials in the URL while scripts load", async ({ page }) => {
    await page.goto("/entrar", { waitUntil: "domcontentloaded" })
    const form = page.locator("form").filter({ has: page.locator('input[name="username"]') })
    await expect(form).toHaveAttribute("method", "post")
    await expect(form.locator('input[name="username"]')).toBeDisabled()
    await expect(form.locator('input[name="password"]')).toBeDisabled()
    await expect(form.locator('button[type="submit"]')).toBeDisabled()
  })
})

test.describe("Login form", () => {
  test.beforeEach(async ({ authPage }) => {
    await authPage.goto()
  })

  test("renders heading, fields, and submit button", { tag: "@smoke" }, async ({ authPage }) => {
    await expect(authPage.heading).toHaveText("Iniciar sesión")
    await expect(authPage.usernameInput).toBeVisible()
    await expect(authPage.passwordInput).toBeVisible()
    await expect(authPage.submitButton).toHaveText("Entrar")
  })

  test("asks for both fields on an empty submit", async ({ authPage, page }) => {
    await authPage.submitButton.click()
    await expect(page.getByText("El usuario es obligatorio")).toBeVisible()
    await expect(page.getByText("La contraseña es obligatoria")).toBeVisible()
  })

  test("is busy while signing in, then reports rejected credentials", async ({ authPage, page }) => {
    let answer = () => {}
    const held = new Promise<void>((resolve) => { answer = resolve })
    await page.route("**/api/auth/callback/boffmedia**", async (route) => {
      await held
      await route.fulfill({
        status: 401,
        json: { url: new URL("/api/auth/error?error=CredentialsSignin", page.url()).href },
      })
    })

    await authPage.submitLogin("AshKetchum", "not-the-password")
    await expect(authPage.submitButton).toHaveAttribute("aria-busy", "true")

    answer()
    await expect(page.getByText("Usuario o contraseña incorrectos")).toBeVisible()
    await expect(authPage.submitButton).toBeEnabled()
    await expect(page).toHaveURL(/\/entrar$/)
  })
})

test.describe("Register form", () => {
  test.beforeEach(async ({ authPage }) => {
    await authPage.gotoRegister()
  })

  test("renders heading and all register fields", { tag: "@smoke" }, async ({ authPage }) => {
    await expect(authPage.heading).toHaveText("Crear cuenta")
    await expect(authPage.usernameInput).toBeVisible()
    await expect(authPage.emailInput).toBeVisible()
    await expect(authPage.passwordInput).toBeVisible()
    await expect(authPage.confirmPasswordInput).toBeVisible()
    await expect(authPage.submitButton).toHaveText("Crear cuenta")
  })

  test("refuses a password that breaks the policy", async ({ authPage, page }) => {
    await authPage.submitRegister("AshKetchum", "ash@example.com", "short", "short")
    await expect(page.getByText("La contraseña no cumple los requisitos")).toBeVisible()
  })

  test("shows password mismatch error when passwords differ", async ({ authPage, page }) => {
    await authPage.submitRegister("AshKetchum", "ash@example.com", VALID_PASSWORD, `${VALID_PASSWORD}2`)
    await expect(page.getByText("Las contraseñas no coinciden")).toBeVisible()
  })
})
