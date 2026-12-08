import { test, expect } from "../../fixtures"
import { type Page } from "@playwright/test"
import { FIXTURE_MISIONES, FIXTURE_USER_DATA, FIXTURE_USER_DATA_LEGACY } from "@/app/smartrotom/misiones/_utils/fixtures"

/**
 * `isMinecraft()` only checks that `window.mcefQuery` exists, so defining it is
 * the whole stub — but it also flips AppWrapper into re-authenticating through
 * `GET_USER_DATA`, which must therefore answer as the linked account or the
 * shell replaces the app with its account-linking gate. `mcefQuery()` adds
 * the `status: 200` itself when `onSuccess` fires.
 */
async function mockMcef(page: Page, responses: Record<string, unknown>) {
  await page.addInitScript((map) => {
    window.mcefQuery = ({
      request,
      onSuccess,
      onFailure,
    }: {
      request: string
      onSuccess: (response: string) => void
      onFailure: (errorCode: number, errorMessage: string) => void
    }) => {
      const { query } = JSON.parse(request) as { query: string }
      const match = (map as Record<string, unknown>)[query]
      if (match !== undefined) onSuccess(JSON.stringify(match))
      else onFailure(-1, `unmocked query: ${query}`)
    }
  }, responses)
}

async function linkedAccount(page: Page) {
  const session = await page.request.get("/api/auth/session").then((res) => res.json())
  const mc = session?.user?.smartRotomUser
  expect(mc?.uuid, "the test account must be linked to a Minecraft user").toBeTruthy()
  return { username: mc.username as string, uuid: mc.uuid as string }
}

const ACTIVE_FIRST = "Vigente sin objetivos" // id 1: the default pinned quest
const OTHER_ACTIVE = "Vigente con uno" // id 2

test.describe("Misiones — in game, with the dimension", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: FIXTURE_MISIONES })
  })

  test("B-01: En ruta is the first screen, lit in the rail, every sign one click away", { tag: "@smoke" }, async ({ misionesPage }) => {
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.enRutaHeading).toBeVisible()
    await expect(misionesPage.railLink("En ruta")).toHaveAttribute("aria-current", "page")
    for (const label of ["El Tablón", "La Trama", "Mapa del Reino", "La Mochila", "Bitácora", "La Mazmorra"]) {
      await expect(misionesPage.railLink(label)).toBeVisible()
    }
    await expect(misionesPage.railLink("El Tablón")).not.toHaveAttribute("aria-current", "page")
  })

  test("B-02: the old URL lands on En ruta and El Tablón is reached from its sign", async ({ misionesPage, page }) => {
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.enRutaHeading).toBeVisible()
    await misionesPage.railLink("El Tablón").click()
    await expect(page).toHaveURL(/\/smartrotom\/misiones\/tablon$/)
    await expect(misionesPage.tablonHeading).toBeVisible()
    await expect(misionesPage.searchInput).toBeVisible()
    await expect(misionesPage.questPaper(ACTIVE_FIRST)).toBeVisible()
  })

  test("En ruta shows the plaque and the waypoint control in game", async ({ misionesPage }) => {
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.enRutaHeading).toBeVisible()
    await expect(misionesPage.waypointButton).toBeVisible()
  })

  test("B-30: Esc closes the letter and focus returns to the paper", async ({ misionesPage, page }) => {
    await misionesPage.gotoTablon()
    const paper = misionesPage.questPaper(ACTIVE_FIRST)
    await paper.click()
    await expect(misionesPage.letter(ACTIVE_FIRST)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(misionesPage.letter(ACTIVE_FIRST)).toBeHidden()
    await expect(paper).toBeFocused()
  })

  test("B-31: Tab past the last control wraps inside the letter", async ({ misionesPage, page }) => {
    await misionesPage.gotoTablon()
    await misionesPage.questPaper(OTHER_ACTIVE).click()
    const letter = misionesPage.letter(OTHER_ACTIVE)
    await expect(letter).toBeVisible()
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab")
      const inside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
      expect(inside, `focus escaped the letter on Tab ${i + 1}`).toBe(true)
    }
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Shift+Tab")
      const inside = await page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
      expect(inside, `focus escaped the letter on Shift+Tab ${i + 1}`).toBe(true)
    }
  })

  test("B-33: ?quest=<id> opens El Tablón with that letter open", async ({ misionesPage }) => {
    await misionesPage.gotoTablon("2")
    await expect(misionesPage.tablonHeading).toBeVisible()
    await expect(misionesPage.letter(OTHER_ACTIVE)).toBeVisible()
  })

  test("B-34: an unknown or non-numeric ?quest shows the slip and opens nothing", async ({ misionesPage, page }) => {
    for (const quest of ["999999", "abc"]) {
      await misionesPage.gotoTablon(quest)
      await expect(misionesPage.tablonHeading).toBeVisible()
      await expect(misionesPage.notOnBoardSlip).toBeVisible()
      await expect(page.getByRole("dialog")).toHaveCount(0)
    }
  })
})

test.describe("Misiones — in game, an older jar (no dimension)", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA_LEGACY, ...mc }, getMisiones: FIXTURE_MISIONES })
  })

  test("En ruta and El Tablón still render and a letter still opens", async ({ misionesPage }) => {
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.enRutaHeading).toBeVisible()
    await misionesPage.gotoTablon("1")
    await expect(misionesPage.letter(ACTIVE_FIRST)).toBeVisible()
  })
})

test.describe("Misiones — outside the game", () => {
  test("B-26: En ruta says the board is only readable in-game; no mcef, no plaque, no waypoint", async ({ misionesPage, page }) => {
    await misionesPage.gotoEnRuta()
    await expect(page.getByText(/sólo puede leerse desde el juego/i)).toBeVisible()
    expect(await page.evaluate(() => typeof window.mcefQuery)).toBe("undefined")
    await expect(misionesPage.waypointButton).toHaveCount(0)
    await expect(page.getByRole("heading", { name: "Rumbo" })).toHaveCount(0)
  })
})
