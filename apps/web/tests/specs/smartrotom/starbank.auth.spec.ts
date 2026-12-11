import { test, expect } from "../../fixtures"
import { type Page } from "@playwright/test"
import { mockGet, apiOk } from "../../helpers/api"
import { amountPattern } from "../../pages/smartrotom/starbank.page"

const API = "**/smartrotom"

const ACCOUNTS = [
  { id: 1, name: "Principal", balance: 1500, type: "MAIN", image: null },
  { id: 2, name: "Ahorros", balance: 500, type: "SECONDARY", image: null },
]

const FINE = { id: 7, code: "MU-0007", amount: 250, reason: "Exceso de velocidad", status: "pending" }

const HISTORY = [
  { id: 12, from: 99, to: 1, amount: 300, reason: "Premio de liga", date: "2026-12-10T10:00:00.000Z", fromBalance: 0, toBalance: 1500, type: "RECOMPENSA", displayName: "Liga" },
]

/** The page reads the signed-in player's uuid from the session, so the mocks need not know it. */
async function mockStarbank(page: Page) {
  await mockGet(page, `${API}/starbank/accounts/**`, apiOk(ACCOUNTS))
  await mockGet(page, `${API}/starbank/transactions/**`, apiOk(HISTORY))
  await mockGet(page, `${API}/gobierno/hacienda/multas?**`, apiOk([FINE]))
  await mockGet(page, `${API}/wigglypop/orders/user/**`, apiOk([]))
}

test.describe("Starbank Cartera — Inicio", () => {
  test("the hero shows the sum of every account, not one balance", { tag: "@smoke" }, async ({ starbankPage, page }) => {
    await mockStarbank(page)
    await starbankPage.goto()
    await expect(starbankPage.inicioHero).toContainText(amountPattern(2000))
  })

  test("the history is asked with range params", async ({ starbankPage, page }) => {
    await mockStarbank(page)
    const request = page.waitForRequest((r) => /\/starbank\/transactions\/user\//.test(r.url()))
    await starbankPage.goto()
    const url = new URL((await request).url())
    expect(url.searchParams.get("limit")).toBe("500")
  })

  test("a pending fine is paid in two steps, once", async ({ starbankPage, page }) => {
    await mockStarbank(page)
    let payCalls = 0
    await page.route(`${API}/gobierno/hacienda/multas/*/pay`, (route) => {
      payCalls += 1
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(apiOk({})) })
    })
    await starbankPage.goto()

    await expect(starbankPage.bandeja).toContainText("MU-0007")
    await starbankPage.payFineButton.click()
    expect(payCalls).toBe(0) // asking first: nothing is charged yet

    await starbankPage.fineConfirmButton().click()
    await expect.poll(() => payCalls).toBe(1)
  })
})

test.describe("Starbank Cartera — Enviar", () => {
  test("search, pick, confirm: one transfer with an Idempotency-Key", async ({ starbankPage, page }) => {
    await mockStarbank(page)
    await mockGet(page, `${API}/starbank/recipients?**`, apiOk([{ name: "Misty", accountId: 42, online: true, lastSeen: null }]))
    const sent: Array<Record<string, string>> = []
    await page.route(`${API}/starbank/transfer`, (route) => {
      sent.push(route.request().headers())
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(apiOk({ transactionId: 99 })) })
    })

    await starbankPage.gotoEnviar()
    await starbankPage.searchPlayer.fill("Mis")
    await page.getByRole("option", { name: /Misty/ }).click()
    await starbankPage.amountInput.fill("100")
    await starbankPage.sendConfirmButton.click()

    await expect.poll(() => sent.length).toBe(1)
    expect(sent[0]["idempotency-key"]).toBeTruthy()
  })
})
