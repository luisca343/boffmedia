import { test, expect } from "../../fixtures"
import { type Page } from "@playwright/test"
import { FIXTURE_MISIONES, FIXTURE_USER_DATA, FIXTURE_USER_DATA_LEGACY } from "@/app/smartrotom/misiones/_utils/fixtures"
import { ARCHIVO_PATH, BITACORA_PATH, EN_RUTA_PATH, MAPA_PATH, MOCHILA_PATH, TABLON_PATH, TRAMA_PATH, characterPath, mapPath, missionPath } from "../../pages/smartrotom/misiones.page"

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
    for (const label of ["El Tablón", "La Trama", "Mapa del Reino", "Archivo", "La Mazmorra"]) {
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

/** Fixture facts the SL2 pages are checked against; read from the data, never typed twice. */
const byStatus = (status: string) => FIXTURE_MISIONES.quests.filter((q) => q.status === status)
const CLOSED = [...byStatus("COMPLETED"), ...byStatus("FAILED")]
const MARTA = { key: "u-marta", name: "Marta", dialogId: 100 } // dialog 100, first located spot
const MARTA_QUESTS = FIXTURE_MISIONES.quests.filter((q) => q.dialogId === MARTA.dialogId)
const ACTIVE_LINK = FIXTURE_MISIONES.quests.find((q) => q.id === 12)! // «Eslabón previo», ACTIVE, nextQuest 11
const LOCKED = FIXTURE_MISIONES.quests.find((q) => q.id === 11)! // «Sellada por cadena», requires 12
const THREE_OBJECTIVES = FIXTURE_MISIONES.quests.find((q) => q.id === 3)! // «Vigente con tres»
const UNPLACED = FIXTURE_MISIONES.quests.find((q) => q.id === 20)! // dialog 104 has no npcLocations

test.describe("Misiones SL2 — Archivo, misión and personaje pages", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: FIXTURE_MISIONES })
  })

  test("B-46: Archivo opens from the rail with three tags and the tab in the URL", { tag: "@smoke" }, async ({ misionesPage, page }) => {
    await misionesPage.gotoEnRuta()
    await misionesPage.railLink("Archivo").click()
    await expect(page).toHaveURL(new RegExp(`${ARCHIVO_PATH}$`))
    await expect(misionesPage.archivoHeading).toBeVisible()
    await expect(misionesPage.railLink("Archivo")).toHaveAttribute("aria-current", "page")
    for (const label of ["Bitácora", "La Mochila", "Mochila"]) {
      await expect(misionesPage.railLink(label)).toHaveCount(0)
    }
    await expect(misionesPage.archivoTabs.getByRole("link")).toHaveCount(3)
    await expect(misionesPage.archivoTab("Personajes")).toHaveAttribute("aria-current", "page")

    for (const [label, tab] of [["Botín", "botin"], ["Historial", "historial"], ["Personajes", "personajes"]] as const) {
      await misionesPage.archivoTab(label).click()
      await expect(page).toHaveURL(new RegExp(`${ARCHIVO_PATH}\\?tab=${tab}$`))
      await expect(misionesPage.archivoTab(label)).toHaveAttribute("aria-current", "page")
    }
  })

  test("an unknown ?tab falls back to Personajes", async ({ misionesPage }) => {
    for (const tab of ["nada", ""]) {
      await misionesPage.gotoArchivo(tab)
      await expect(misionesPage.archivoHeading).toBeVisible()
      await expect(misionesPage.archivoTab("Personajes")).toHaveAttribute("aria-current", "page")
      await expect(misionesPage.archivoTab("Botín")).not.toHaveAttribute("aria-current", "page")
    }
  })

  test("Personajes lists each located giver once, linked by key, never by name", async ({ misionesPage, page }) => {
    await misionesPage.gotoArchivo("personajes")
    const links = page.locator(`main a[href^="/smartrotom/misiones/personaje/"]`)
    await expect(links.first()).toBeVisible()
    for (const href of await links.evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""))) {
      expect(href, "a personaje link carries a uuid or d<dialogId>").toMatch(/\/personaje\/(u-[\w-]+|d\d+)$/)
    }
    await expect(page.locator(`main a[href="${characterPath(MARTA.key)}"]`)).toHaveCount(1)
  })

  test("B-47: Historial lists the completed then the failed quests, each linking to its misión page", async ({ misionesPage, page }) => {
    await misionesPage.gotoArchivo("historial")
    const rows = page.locator(`main a[href^="/smartrotom/misiones/mision/"]`)
    await expect(rows).toHaveCount(CLOSED.length)
    await expect(rows).toHaveText(CLOSED.map((q) => q.name))
    for (const [index, quest] of CLOSED.entries()) {
      await expect(rows.nth(index)).toHaveAttribute("href", missionPath(quest.id))
    }
    await rows.first().click()
    await expect(page).toHaveURL(new RegExp(`${missionPath(CLOSED[0].id)}$`))
    await expect(misionesPage.pageHeading(CLOSED[0].name)).toBeVisible()
  })

  test("B-48: /bitacora lands on Archivo › Personajes and leaves no history entry", async ({ misionesPage, page }) => {
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.enRutaHeading).toBeVisible()
    const before = await page.evaluate(() => history.length)
    await page.goto(BITACORA_PATH)
    await expect(page).toHaveURL(new RegExp(`${ARCHIVO_PATH}\\?tab=personajes$`))
    await expect(misionesPage.archivoTab("Personajes")).toHaveAttribute("aria-current", "page")
    expect(await page.evaluate(() => history.length)).toBe(before + 1)
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`${EN_RUTA_PATH}$`))
  })

  test("B-49: /mochila?x=1 lands on Archivo › Botín and keeps the query", async ({ misionesPage, page }) => {
    const response = await page.request.get(`${MOCHILA_PATH}?x=1`, { maxRedirects: 0 })
    expect(response.status()).toBe(308)
    await page.goto(`${MOCHILA_PATH}?x=1`)
    await expect(page).toHaveURL((url) => url.pathname === ARCHIVO_PATH && url.searchParams.get("tab") === "botin" && url.searchParams.get("x") === "1")
    await expect(misionesPage.archivoTab("Botín")).toHaveAttribute("aria-current", "page")
  })

  test("B-50: a misión page shows objectives, the chain around it and the giver linked", async ({ misionesPage, page }) => {
    await misionesPage.gotoMision(THREE_OBJECTIVES.id)
    await expect(misionesPage.pageHeading(THREE_OBJECTIVES.name)).toBeVisible()
    for (const objective of THREE_OBJECTIVES.objectives) {
      await expect(page.locator("main article").getByText(`${objective.progress}/${objective.total}`).first()).toBeVisible()
    }

    await misionesPage.gotoMision(ACTIVE_LINK.id)
    await expect(misionesPage.pageHeading(ACTIVE_LINK.name)).toBeVisible()
    const giver = misionesPage.boardLink(MARTA.name).first()
    await expect(giver).toHaveAttribute("href", characterPath(MARTA.key))
    // the chain: the quest it opens is one step away
    await page.locator("main article").getByRole("button", { name: new RegExp(LOCKED.name) }).click()
    await expect(page).toHaveURL(new RegExp(`${missionPath(LOCKED.id)}$`))
    await expect(misionesPage.pageHeading(LOCKED.name)).toBeVisible()
  })

  test("B-51: an unknown or non-numeric misión id shows the slip with a way back, and no quest", async ({ misionesPage, page }) => {
    for (const id of ["999999", "abc"]) {
      await misionesPage.gotoMision(id)
      await expect(misionesPage.notOnBoardSlip).toBeVisible()
      await expect(page.locator("main article")).toHaveCount(0)
      await expect(misionesPage.boardLink("Volver al tablón")).toHaveAttribute("href", TABLON_PATH)
    }
  })

  test("B-52: a giver's page shows their lines and every quest they gave, each linking to its misión", async ({ misionesPage, page }) => {
    await misionesPage.gotoPersonaje(MARTA.key)
    await expect(misionesPage.pageHeading(MARTA.name)).toBeVisible()
    const line = FIXTURE_MISIONES.dialogs.find((d) => d.id === MARTA.dialogId)!.text
    await expect(page.getByText(line)).toBeVisible()
    const quests = page.locator(`main a[href^="/smartrotom/misiones/mision/"]`)
    await expect(quests).toHaveCount(MARTA_QUESTS.length)
    for (const [index, quest] of MARTA_QUESTS.entries()) {
      await expect(quests.nth(index)).toHaveAttribute("href", missionPath(quest.id))
    }
  })

  test("B-53: a d<dialogId> key resolves a giver nobody located; an unknown key shows the slip", async ({ misionesPage, page }) => {
    await misionesPage.gotoPersonaje(`d${UNPLACED.dialogId}`)
    await expect(misionesPage.pageHeading("Sin nombre")).toBeVisible()
    await expect(misionesPage.boardLink(UNPLACED.name)).toHaveAttribute("href", missionPath(UNPLACED.id))

    for (const key of ["nadie", "d999999", MARTA.name]) {
      await misionesPage.gotoPersonaje(key)
      await expect(misionesPage.characterNotFoundSlip).toBeVisible()
      await expect(misionesPage.boardLink("Volver al Archivo")).toHaveAttribute("href", `${ARCHIVO_PATH}?tab=personajes`)
    }
  })

  test("B-54: from a locked letter the giver opens their page and «Te falta» opens the required misión", async ({ misionesPage, page }) => {
    await misionesPage.gotoTablon(String(LOCKED.id))
    const letter = misionesPage.letter(LOCKED.name)
    await expect(letter).toBeVisible()
    await letter.getByRole("link", { name: MARTA.name, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`${characterPath(MARTA.key)}$`))
    await expect(letter).toBeHidden()
    await expect(misionesPage.pageHeading(MARTA.name)).toBeVisible()

    await misionesPage.gotoTablon(String(LOCKED.id))
    await expect(letter).toBeVisible()
    await letter.getByRole("link", { name: `Completa ${ACTIVE_LINK.name}` }).click()
    await expect(page).toHaveURL(new RegExp(`${missionPath(ACTIVE_LINK.id)}$`))
    await expect(letter).toBeHidden()
    await expect(misionesPage.pageHeading(ACTIVE_LINK.name)).toBeVisible()
  })
})

/** SL3: the chain «Eslabón previo» → «Sellada por cadena» is the one string the fixtures draw. */
test.describe("Misiones SL3 — La Trama", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: FIXTURE_MISIONES })
  })

  test("B-59: at 1280x720 the wall fits without scrolling the page", async ({ misionesPage, page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await misionesPage.gotoTrama()
    await expect(misionesPage.tramaHeading).toBeVisible()
    await expect(misionesPage.wall).toBeVisible()
    await expect(misionesPage.strip).toBeVisible()
    const overflow = await page.locator("main.ms-cork").evaluate((el) => el.scrollHeight - el.clientHeight)
    expect(overflow).toBeLessThanOrEqual(1)
  })

  test("B-57: the quest opened on El Tablón is the one selected on La Trama, with its next step", async ({ misionesPage, page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await misionesPage.gotoTablon(String(LOCKED.id))
    await expect(misionesPage.letter(LOCKED.name)).toBeVisible()
    await page.keyboard.press("Escape")
    await misionesPage.railLink("La Trama").click()
    await expect(page).toHaveURL(new RegExp(`${TRAMA_PATH}$`))
    await expect(misionesPage.wallCard(LOCKED.name)).toHaveAttribute("aria-pressed", "true")
    await expect(misionesPage.strip.getByRole("heading", { name: LOCKED.name })).toBeVisible()
    await expect(misionesPage.strip.getByText(/Te falta/)).toBeVisible()
    await expect(misionesPage.strip.getByRole("link", { name: "Abrir la misión" })).toHaveAttribute("href", missionPath(LOCKED.id))
  })

  test("B-58: below 1180px the stacked view replaces the wall and keeps the same selection", async ({ misionesPage, page }) => {
    await page.setViewportSize({ width: 1100, height: 720 })
    await misionesPage.gotoTablon(String(LOCKED.id))
    await page.keyboard.press("Escape")
    await misionesPage.railLink("La Trama").click()
    await expect(misionesPage.tramaHeading).toBeVisible()
    await expect(misionesPage.wallCard(LOCKED.name)).toBeHidden()
    await expect(misionesPage.pick(LOCKED.name)).toHaveAttribute("aria-pressed", "true")
    await expect(misionesPage.strip.getByRole("heading", { name: "Hilos que llegan" })).toBeVisible()
    // picking another paper moves the strip with it
    await misionesPage.pick(ACTIVE_LINK.name).click()
    await expect(misionesPage.pick(ACTIVE_LINK.name)).toHaveAttribute("aria-pressed", "true")
    await expect(misionesPage.strip.getByRole("heading", { name: ACTIVE_LINK.name, level: 2 })).toBeVisible()
    // and widening the window brings the wall back on the same paper
    await page.setViewportSize({ width: 1280, height: 720 })
    await expect(misionesPage.wallCard(ACTIVE_LINK.name)).toHaveAttribute("aria-pressed", "true")
  })

  test("B-55: a card links to its misión and its giver's own page, by id and key", async ({ misionesPage, page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await misionesPage.gotoTrama()
    await expect(misionesPage.wall.getByRole("link", { name: `Abrir la misión ${ACTIVE_LINK.name}` })).toHaveAttribute("href", missionPath(ACTIVE_LINK.id))
    await expect(misionesPage.wall.getByRole("link", { name: `Personaje: ${MARTA.name}` }).first()).toHaveAttribute("href", characterPath(MARTA.key))
  })

  test("B-56: at 854x432 the strings are labelled, the key explains them and loose ends are 24px or taller", async ({ misionesPage, page }) => {
    await page.setViewportSize({ width: 854, height: 432 })
    await misionesPage.gotoTrama()
    await expect(misionesPage.tramaHeading).toBeVisible()
    await misionesPage.pick(ACTIVE_LINK.name).click()
    await expect(misionesPage.strip.getByText("Desbloquea", { exact: true })).toBeVisible()
    // the key and the loose ends sit beside the wall (wide) or after the stack (narrow), not inside it
    const key = page.getByRole("list", { name: "Qué significa cada hilo" })
    for (const word of ["Desbloquea", "Requiere", "Relacionado"]) await expect(key.getByText(word, { exact: true })).toBeVisible()
    const ends = page.locator("a.ms-cabo:visible")
    expect(await ends.count()).toBeGreaterThan(0)
    for (const height of await ends.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) {
      expect(height).toBeGreaterThanOrEqual(24)
    }
  })
})

/**
 * SL4: the fixture givers with quests stand at Marta (two spots, dialog 100), Hugo (dialog 101)
 * in the overworld and Brasa (dialog 102) in the Nether; Ines gives nothing, so has no pin. The
 * player stands at 0,0 in the overworld, so the tracked quest (id 1) resolves to Marta's nearer spot.
 */
const HUGO = { key: "u-hugo", name: "Hugo" }
const HUGO_QUEST = THREE_OBJECTIVES // dialog 101
const NETHER_QUEST = FIXTURE_MISIONES.quests.find((q) => q.id === 19)! // «Del Nether», dialog 102
const BRASA = { key: "u-brasa", name: "Brasa" }
const TRACKED = FIXTURE_MISIONES.quests.find((q) => q.id === 1)! // the default pinned quest, Marta's

test.describe("Misiones SL4 — Mapa del Reino", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: FIXTURE_MISIONES })
    await page.setViewportSize({ width: 1280, height: 720 })
  })

  test("B-60: the map opens from the rail with giver pins, the cartouche and the player's marker", { tag: "@smoke" }, async ({ misionesPage, page }) => {
    await misionesPage.gotoEnRuta()
    await misionesPage.railLink("Mapa del Reino").click()
    await expect(page).toHaveURL(new RegExp(`${MAPA_PATH}$`))
    await expect(misionesPage.mapaHeading).toBeVisible()
    await expect(misionesPage.railLink("Mapa del Reino")).toHaveAttribute("aria-current", "page")
    await expect(misionesPage.mapPin(HUGO.name)).toBeVisible()
    await expect(misionesPage.mapPin("Marta")).toHaveCount(2)
    // a giver who hands out nothing is not a pin
    await expect(misionesPage.mapPin("Ines")).toHaveCount(0)
    await expect(misionesPage.mapFrame.getByRole("img", { name: "Tú" })).toBeVisible()
    await expect(misionesPage.worldButton("Mundo principal")).toHaveAttribute("aria-pressed", "true")
    await expect(misionesPage.selectedPins).toHaveCount(0)
  })

  test("B-62: ?npc=<key> selects that giver's pin and opens its card", async ({ misionesPage }) => {
    await misionesPage.gotoMapa({ npc: HUGO.key })
    await expect(misionesPage.mapPin(HUGO.name)).toHaveAttribute("aria-pressed", "true")
    await expect(misionesPage.selectedPins).toHaveCount(1)
    const card = misionesPage.pinCard(HUGO.name)
    await expect(card).toBeVisible()
    await expect(card.getByRole("link", { name: HUGO_QUEST.name })).toHaveAttribute("href", missionPath(HUGO_QUEST.id))
    await expect(card.getByRole("link", { name: `Ver ficha de ${HUGO.name}` })).toHaveAttribute("href", characterPath(HUGO.key))
  })

  test("?quest=<id> in another world brings that world up with its giver selected", async ({ misionesPage }) => {
    await misionesPage.gotoMapa({ quest: NETHER_QUEST.id })
    await expect(misionesPage.worldButton("El Nether")).toHaveAttribute("aria-pressed", "true")
    await expect(misionesPage.mapPin(BRASA.name)).toHaveAttribute("aria-pressed", "true")
    await expect(misionesPage.pinCard(BRASA.name).getByRole("link", { name: NETHER_QUEST.name })).toBeVisible()
    await expect(misionesPage.mapPin(HUGO.name)).toHaveCount(0)
  })

  test("B-64: an unknown ?npc or ?quest shows the slip and selects nothing", async ({ misionesPage }) => {
    for (const target of [{ npc: "nadie" }, { npc: "Hugo" }, { quest: "999999" }, { quest: "abc" }]) {
      await misionesPage.gotoMapa(target)
      await expect(misionesPage.mapaHeading).toBeVisible()
      await expect(misionesPage.notOnMapSlip).toBeVisible()
      await expect(misionesPage.selectedPins).toHaveCount(0)
      await expect(misionesPage.mapFrame.getByRole("region")).toHaveCount(0)
    }
  })

  test("the cartouche switches worlds: each shows only its own givers", async ({ misionesPage }) => {
    await misionesPage.gotoMapa()
    await expect(misionesPage.mapPin(HUGO.name)).toBeVisible()
    await misionesPage.worldButton("El Nether").click()
    await expect(misionesPage.worldButton("El Nether")).toHaveAttribute("aria-pressed", "true")
    await expect(misionesPage.mapPin(BRASA.name)).toBeVisible()
    await expect(misionesPage.mapPin(HUGO.name)).toHaveCount(0)
    // the player stands in the overworld, so the Nether draws no «Tú»
    await expect(misionesPage.mapFrame.getByRole("img", { name: "Tú" })).toHaveCount(0)
    await misionesPage.worldButton("Mundo principal").click()
    await expect(misionesPage.mapPin(HUGO.name)).toBeVisible()
  })

  test("Esc on the card closes it and nothing stays selected", async ({ misionesPage, page }) => {
    await misionesPage.gotoMapa({ npc: HUGO.key })
    const card = misionesPage.pinCard(HUGO.name)
    await card.getByRole("link", { name: HUGO_QUEST.name }).focus()
    await page.keyboard.press("Escape")
    await expect(card).toHaveCount(0)
    await expect(misionesPage.selectedPins).toHaveCount(0)
  })

  test("B-63: «Ver en el mapa» on En ruta opens the map on the tracked quest's giver", async ({ misionesPage, page }) => {
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.mapLink).toHaveAttribute("href", mapPath({ quest: TRACKED.id }))
    await misionesPage.mapLink.click()
    await expect(page).toHaveURL(new RegExp(`${MAPA_PATH}\\?quest=${TRACKED.id}$`))
    await expect(misionesPage.selectedPins).toHaveCount(1)
    await expect(misionesPage.mapPin("Marta", { pressed: true })).toBeVisible()
    await expect(misionesPage.pinCard("Marta")).toBeVisible()
  })

  test("«Ver en el mapa» on the letter, the misión and the personaje pages carries the id or key", async ({ misionesPage, page }) => {
    await misionesPage.gotoTablon(String(HUGO_QUEST.id))
    const letter = misionesPage.letter(HUGO_QUEST.name)
    await expect(letter).toBeVisible()
    await expect(letter.getByRole("link", { name: "Ver en el mapa" })).toHaveAttribute("href", mapPath({ quest: HUGO_QUEST.id }))

    await misionesPage.gotoMision(HUGO_QUEST.id)
    await expect(misionesPage.pageHeading(HUGO_QUEST.name)).toBeVisible()
    await expect(misionesPage.mapLink).toHaveAttribute("href", mapPath({ quest: HUGO_QUEST.id }))

    await misionesPage.gotoPersonaje(HUGO.key)
    await expect(misionesPage.pageHeading(HUGO.name)).toBeVisible()
    await expect(misionesPage.mapLink).toHaveAttribute("href", mapPath({ npc: HUGO.key }))
    await misionesPage.mapLink.click()
    await expect(page).toHaveURL(new RegExp(`${MAPA_PATH}\\?npc=${HUGO.key}$`))
    await expect(misionesPage.mapPin(HUGO.name)).toHaveAttribute("aria-pressed", "true")
  })

  test("no «Ver en el mapa» where the giver has no place: a quest and a giver nobody located", async ({ misionesPage }) => {
    await misionesPage.gotoMision(UNPLACED.id)
    await expect(misionesPage.pageHeading(UNPLACED.name)).toBeVisible()
    await expect(misionesPage.mapLink).toHaveCount(0)
    await misionesPage.gotoPersonaje(`d${UNPLACED.dialogId}`)
    await expect(misionesPage.pageHeading("Sin nombre")).toBeVisible()
    await expect(misionesPage.mapLink).toHaveCount(0)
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

/**
 * SL7: up to three tracked quests (A4). The fixtures' active quests 1, 2 and 3 are the three pins;
 * «Eslabón previo» (id 12) is a fourth that is active but not pinned. The player stands at 0,0 in the
 * overworld, so every giver has a bearing.
 */
const TRACKED_THREE = [
  FIXTURE_MISIONES.quests.find((q) => q.id === 1)!.name,
  FIXTURE_MISIONES.quests.find((q) => q.id === 2)!.name,
  FIXTURE_MISIONES.quests.find((q) => q.id === 3)!.name,
]
const FOURTH = FIXTURE_MISIONES.quests.find((q) => q.id === 12)!.name

test.describe("Misiones SL7 — three tracked quests", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: FIXTURE_MISIONES })
    await page.setViewportSize({ width: 1280, height: 720 })
  })

  test("B-79: a legacy single id in misiones:tracked is tracked and the key now holds a one-item array", async ({ misionesPage }) => {
    await misionesPage.seedTracked("3")
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.trackedPapers).toHaveCount(1)
    await expect(misionesPage.trackedPapers.first()).toContainText(TRACKED_THREE[2])
    await expect.poll(() => misionesPage.trackedStorage()).toBe("[3]")
  })

  test("B-80: three tracked quests give three papers, each with its next step, giver and distance", async ({ misionesPage }) => {
    await misionesPage.seedTracked("[1,2,3]")
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.trackedPapers).toHaveCount(3)
    for (const [index, name] of TRACKED_THREE.entries()) {
      const paper = misionesPage.trackedPapers.nth(index)
      await expect(paper).toContainText(name)
      await expect(paper).toContainText("Siguiente")
      await expect(paper.getByRole("link", { name: /Marta|Hugo/ })).toBeVisible()
      // a distance is written once: on the plaque for the paper it follows, on the paper's own strip for the rest
      if (index === 0) await expect(paper).toContainText("En la brújula")
      else await expect(paper).toContainText(/\d+ bloques? · /)
    }
    await expect(misionesPage.page.getByRole("heading", { name: "Rumbo" })).toBeVisible()
    await expect(misionesPage.page.getByText(/^\d+ bloques?$/)).toHaveCount(1)
    for (const name of TRACKED_THREE) await expect(misionesPage.releaseButton(name)).toBeVisible()
  })

  test("«Desclavar» takes a paper off En ruta and the key follows", async ({ misionesPage }) => {
    await misionesPage.seedTracked("[1,2,3]")
    await misionesPage.gotoEnRuta()
    await misionesPage.releaseButton(TRACKED_THREE[1]).click()
    await expect(misionesPage.trackedPapers).toHaveCount(2)
    await expect.poll(() => misionesPage.trackedStorage()).toBe("[1,3]")
  })

  test("B-78: pinning a fourth asks which to replace, and cancelling changes nothing", async ({ misionesPage, page }) => {
    await misionesPage.seedTracked("[1,2,3]")
    await misionesPage.gotoEnRuta()
    const pin = misionesPage.pinRowButton(FOURTH)
    await pin.focus()
    await page.keyboard.press("Enter")
    await expect(misionesPage.replaceDialog).toBeVisible()
    for (const name of TRACKED_THREE) await expect(misionesPage.replaceDialog.getByRole("button", { name: new RegExp(`^${name}`) })).toBeVisible()
    // focus is inside the prompt, on the safe answer
    await expect(misionesPage.replaceDialog.getByRole("button", { name: "Cancelar" })).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(misionesPage.replaceDialog).toBeHidden()
    await expect(pin).toBeFocused()
    await expect(misionesPage.trackedPapers).toHaveCount(3)
    expect(await misionesPage.trackedStorage()).toBe("[1,2,3]")

    await pin.click()
    await misionesPage.replaceDialog.getByRole("button", { name: "Cancelar" }).click()
    await expect(misionesPage.replaceDialog).toBeHidden()
    expect(await misionesPage.trackedStorage()).toBe("[1,2,3]")
  })

  test("B-78: choosing one in the prompt replaces it in place", async ({ misionesPage }) => {
    await misionesPage.seedTracked("[1,2,3]")
    await misionesPage.gotoEnRuta()
    await misionesPage.pinRowButton(FOURTH).click()
    await misionesPage.replaceDialog.getByRole("button", { name: new RegExp(`^${TRACKED_THREE[1]}`) }).click()
    await expect(misionesPage.replaceDialog).toBeHidden()
    await expect(misionesPage.trackedPapers).toHaveCount(3)
    await expect(misionesPage.trackedPapers.nth(1)).toContainText(FOURTH)
    await expect.poll(() => misionesPage.trackedStorage()).toBe("[1,12,3]")
  })

  test("the letter pins and unpins; at three its prompt takes Esc before the letter does", async ({ misionesPage, page }) => {
    await misionesPage.seedTracked("[1,2,3]")
    await misionesPage.gotoTablon(String(12))
    const letter = misionesPage.letter(FOURTH)
    await expect(letter).toBeVisible()
    await letter.getByRole("button", { name: "Clavar", exact: true }).click()
    await expect(misionesPage.replaceDialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(misionesPage.replaceDialog).toBeHidden()
    await expect(letter).toBeVisible()
    await expect.poll(() => misionesPage.trackedStorage()).toBe("[1,2,3]")
  })
})

/**
 * SL7-T4: per-giver stationery. Two givers with a row (the dev server's «Guardian | …» dialog 4 and
 * «Acreedor | …» dialog 8) and one without; the fixtures are extended here so the shared ones keep
 * the counts the other specs rely on.
 */
const STATIONERY_QUESTS = [
  { ...FIXTURE_MISIONES.quests.find((q) => q.id === 1)!, id: 31, name: "Carta del Guardián", dialogId: 4 },
  { ...FIXTURE_MISIONES.quests.find((q) => q.id === 1)!, id: 32, name: "Pagaré del Acreedor", dialogId: 8 },
  { ...FIXTURE_MISIONES.quests.find((q) => q.id === 1)!, id: 33, name: "Carta sin papel propio", dialogId: 100 },
]
const STATIONERY_MISIONES = {
  ...FIXTURE_MISIONES,
  quests: [...FIXTURE_MISIONES.quests, ...STATIONERY_QUESTS],
  dialogs: [
    ...FIXTURE_MISIONES.dialogs,
    { id: 4, name: "Guardian | Saludo", text: "Otro más.", questId: -1, requirements: FIXTURE_MISIONES.dialogs[0].requirements, npcLocations: [] },
    { id: 8, name: "Acreedor | Cerrado", text: "Cerrado.", questId: -1, requirements: FIXTURE_MISIONES.dialogs[0].requirements, npcLocations: [] },
  ],
}

test.describe("Misiones SL7 — stationery per giver", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: STATIONERY_MISIONES })
    await page.setViewportSize({ width: 1280, height: 720 })
  })

  test("B-81: a giver with a row writes on their stationery and the paper type does not change", async ({ misionesPage }) => {
    await misionesPage.gotoTablon()
    const guardian = misionesPage.questPaper("Carta del Guardián")
    const acreedor = misionesPage.questPaper("Pagaré del Acreedor")
    await expect(guardian).toContainText("Guardián del Descenso")
    await expect(acreedor).toContainText("Casa del Acreedor")
    // the same paper type as the quest with no row (a plain letter)
    for (const paper of [guardian, acreedor, misionesPage.questPaper("Carta sin papel propio")]) await expect(paper).toHaveClass(/ms-papel-carta/)
    await expect(guardian.locator(".ms-mb-b")).toHaveCount(1)
  })

  test("B-82: a giver without a row gets the default letter", async ({ misionesPage }) => {
    await misionesPage.gotoTablon()
    const plain = misionesPage.questPaper("Carta sin papel propio")
    await expect(plain).toBeVisible()
    await expect(plain.locator(".ms-mb, .ms-mb-b, .ms-mb-t")).toHaveCount(0)
    await expect(plain).not.toContainText(/Descenso|Acreedor/)
  })

  test("B-81: the open letter wears the giver's letterhead", async ({ misionesPage }) => {
    await misionesPage.gotoTablon("32")
    await expect(misionesPage.letter("Pagaré del Acreedor")).toContainText("Casa del Acreedor")
  })
})

/**
 * La Mazmorra reads the public API from the browser, not the game, so the two
 * dungeon reads are answered here: a ranking that holds the test account, and
 * five runs, a 404 (a player who has never finished one) or a 500 (the read failed).
 */
async function mockDungeons(page: Page, mc: { username: string; uuid: string }, runs: boolean | "error") {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }
  const ok = (data: unknown) => ({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ statusCode: 200, success: true, data }) })
  const ranking = [
    { uuid: "u-1", rank: 1, nombre: "Ambar", mejorPisos: 42, completadas: 9, partidas: 31, mejorTiempoMs: 3492000 },
    { uuid: "u-2", rank: 2, nombre: "Mirto", mejorPisos: 19, completadas: 1, partidas: 9, mejorTiempoMs: 2174000 },
    { uuid: mc.uuid, rank: 3, nombre: mc.username, mejorPisos: 17, completadas: 0, partidas: 6, mejorTiempoMs: null },
  ]
  const recentRuns = [12, 17, 9, 30, 4].map((floors, i) => ({
    etapaFinal: 3 + (i % 3),
    pisosSuperados: floors,
    completada: floors === 30,
    duracionMs: 600000 + i * 60000,
    muertes: i % 3,
    abandono: floors === 9,
    party: i % 2 === 0 ? [mc.username, "Ambar"] : [mc.username],
    fecha: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
  }))
  const stats = { rank: 3, mejorPartida: { etapaFinal: 5, pisosSuperados: 17, completada: false, duracionMs: 1868000, maldiciones: ["a", "b"] }, recentRuns }
  await page.route("**/dungeons/ranking**", (route) => route.fulfill(route.request().method() === "OPTIONS" ? { status: 204, headers: cors } : ok(ranking)))
  await page.route("**/dungeons/stats/**", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors })
    if (runs === "error") return route.fulfill({ status: 500, contentType: "application/json", headers: cors, body: JSON.stringify({ statusCode: 500, success: false, message: "boom" }) })
    return route.fulfill(runs ? ok(stats) : { status: 404, contentType: "application/json", headers: cors, body: JSON.stringify({ statusCode: 404, success: false, message: "no runs" }) })
  })
}

test.describe("Misiones SL5 — La Mazmorra", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: FIXTURE_MISIONES })
  })

  test("B-66: a player with runs sees the slate, their best run and their five newest runs", async ({ misionesPage, page }) => {
    await mockDungeons(page, await linkedAccount(page), true)
    await misionesPage.gotoMazmorra()
    await expect(misionesPage.mazmorraHeading).toBeVisible()
    await expect(misionesPage.slate).toBeVisible()
    await expect(misionesPage.slate.getByText("Tú", { exact: true })).toBeVisible()
    await expect(misionesPage.recordHeading).toBeVisible()
    await expect(misionesPage.runsHeading).toBeVisible()
    await expect(misionesPage.runRows).toHaveCount(5)
    await expect(misionesPage.noRunsMemo).toHaveCount(0)
  })

  test("B-67: a player with no runs sees the slate and a memo instead of the record and the runs", async ({ misionesPage, page }) => {
    await mockDungeons(page, await linkedAccount(page), false)
    await misionesPage.gotoMazmorra()
    await expect(misionesPage.slate).toBeVisible()
    await expect(misionesPage.noRunsMemo).toBeVisible()
    await expect(misionesPage.recordHeading).toHaveCount(0)
    await expect(misionesPage.runsHeading).toHaveCount(0)
  })

  test("B-68: a failed stats read says so with a retry, not «never been down», and the slate still renders", async ({ misionesPage, page }) => {
    await mockDungeons(page, await linkedAccount(page), "error")
    await misionesPage.gotoMazmorra()
    await expect(misionesPage.slate).toBeVisible()
    await expect(page.getByText("No se pudo leer tu marca en la mazmorra.").filter({ visible: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Volver a leer" })).toBeVisible()
    await expect(misionesPage.noRunsMemo).toHaveCount(0)
  })
})

/**
 * Outside the game the board reads GET /smartrotom/misiones/me with the session's
 * bearer token, so the call is cross-origin and answers its preflight here. Returns
 * the requests the page made so a test can count them.
 */
async function mockMe(page: Page, answer: { status: number; data?: unknown }) {
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }
  const calls: string[] = []
  await page.route("**/smartrotom/misiones/me", (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors })
    calls.push(route.request().url())
    const ok = answer.status === 200
    return route.fulfill({
      status: answer.status,
      contentType: "application/json",
      headers: cors,
      body: JSON.stringify(ok ? { statusCode: 200, success: true, data: answer.data } : { statusCode: answer.status, success: false, message: "nope" }),
    })
  })
  return calls
}

test.describe("Misiones SL6 — outside the game", () => {
  test("B-73: a signed-in player reads their quests from /me under the read-only memo; no mcef, no plaque, no waypoint", async ({ misionesPage, page }) => {
    const calls = await mockMe(page, { status: 200, data: FIXTURE_MISIONES })
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.readOnlyMemo).toBeVisible()
    await expect(page.getByText(ACTIVE_FIRST).first()).toBeVisible()
    expect(calls).toHaveLength(1)
    expect(await page.evaluate(() => typeof window.mcefQuery)).toBe("undefined")
    await expect(misionesPage.waypointButton).toHaveCount(0)
    await expect(page.getByRole("heading", { name: "Rumbo" })).toHaveCount(0)
  })

  test("B-73: El Tablón hangs the same papers under the memo, and a letter opens", async ({ misionesPage, page }) => {
    await mockMe(page, { status: 200, data: FIXTURE_MISIONES })
    await misionesPage.gotoTablon()
    await expect(misionesPage.readOnlyMemo).toBeVisible()
    await misionesPage.questPaper(OTHER_ACTIVE).click()
    await expect(misionesPage.letter(OTHER_ACTIVE)).toBeVisible()
    await expect(misionesPage.waypointButton).toHaveCount(0)
  })

  test("B-74: a signed-out visitor is sent to sign in and the page never asks for the quests", async ({ misionesPage, page }) => {
    // The SmartRotom shell owns signed-out: it redirects to /entrar before Misiones
    // renders, with the page to come back to, and nothing asks for the quests.
    await page.unroute("**/api/auth/session").catch(() => undefined)
    await page.route("**/api/auth/session", (route) => route.fulfill({ status: 200, contentType: "application/json", body: "null" }))
    const requests: string[] = []
    page.on("request", (request) => {
      if (request.url().includes("/misiones")) requests.push(request.url())
    })
    await misionesPage.gotoEnRuta()
    await expect(page).toHaveURL(/\/entrar\?redirect=(%2F|\/)smartrotom(%2F|\/)misiones/)
    expect(requests.filter((url) => url.includes("/smartrotom/misiones/me"))).toHaveLength(0)
  })

  test("B-74: an expired session (/me answers 401) gets the sign-in memo, not the unlinked one", async ({ misionesPage, page }) => {
    const calls = await mockMe(page, { status: 401 })
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.enRutaHeading).toBeVisible()
    await expect(misionesPage.signedOutMemo).toBeVisible()
    await expect(misionesPage.signedOutMemo.getByRole("link", { name: "Iniciar sesión" })).toBeVisible()
    await expect(misionesPage.unlinkedMemo).toHaveCount(0)
    await expect(misionesPage.retryButton).toHaveCount(0)
    expect(calls).toHaveLength(1)
  })

  test("B-75: a session with a uuid whose /me answers 403 gets a text-only memo under the sign, no link, no retry", async ({ misionesPage, page }) => {
    // An account with no player at all never gets here: the shell shows its own
    // not-linked page and sends no /misiones request.
    const calls = await mockMe(page, { status: 403 })
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.enRutaHeading).toBeVisible()
    await expect(misionesPage.unlinkedMemo).toBeVisible()
    await expect(misionesPage.unlinkedMemo.getByRole("link")).toHaveCount(0)
    await expect(misionesPage.retryButton).toHaveCount(0)
    expect(calls).toHaveLength(1)
  })

  test("B-77: a 503 from /me shows the torn notice, and «Volver a leer» reads again", async ({ misionesPage, page }) => {
    const calls = await mockMe(page, { status: 503 })
    await misionesPage.gotoTablon()
    await expect(misionesPage.tablonHeading).toBeVisible()
    await expect(misionesPage.tornNotice).toBeVisible()
    await expect(misionesPage.readOnlyMemo).toHaveCount(0)
    await misionesPage.retryButton.click()
    await expect.poll(() => calls.length).toBe(2)
  })
})

/**
 * SL8: event missions. The board reads GET /smartrotom/misiones/events/open from the browser (public, no
 * session), the staff page reads and writes /smartrotom/misiones/events with the session's bearer. Both are
 * cross-origin from the web, so each answer carries CORS and the preflight is answered here. Every body is
 * the API's own envelope: { success, statusCode, data }.
 */
const EVENT_NAME = "Festival de Invierno"
const hours = (n: number) => new Date(Date.now() + n * 3_600_000).toISOString()

interface MockEvent {
  id: number
  title: string
  description: string
  opensAt: string
  closesAt: string
  closed: boolean
  questIds: number[]
  createdAt: string
}

const mockEvent = (over: Partial<MockEvent> = {}): MockEvent => ({
  id: 1,
  title: EVENT_NAME,
  description: "",
  opensAt: hours(-24),
  closesAt: hours(52),
  closed: false,
  questIds: [1, 2],
  createdAt: hours(-48),
  ...over,
})

const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }
const envelope = (status: number, data?: unknown, message?: string, code?: string) => ({
  status,
  contentType: "application/json",
  headers: CORS,
  body: JSON.stringify(status < 400 ? { statusCode: status, success: true, data } : { statusCode: status, success: false, message, code }),
})

/** The public read. `events` is what the API would answer (the board checks the clock again on its own). */
async function mockOpenEvents(page: Page, events: MockEvent[]) {
  await page.route("**/smartrotom/misiones/events/open**", (route) =>
    route.request().method() === "OPTIONS" ? route.fulfill({ status: 204, headers: CORS }) : route.fulfill(envelope(200, events)),
  )
}

/** The real test session plus WINGULL2_ADMIN, so the staff sign and page open without a second account. */
async function asStaff(page: Page) {
  const session = await page.request.get("/api/auth/session").then((res) => res.json())
  const body = { ...session, user: { ...session.user, roles: [...new Set([...(session.user.roles ?? []), "WINGULL2_ADMIN"])] } }
  await page.route("**/api/auth/session", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }))
}

interface StaffMock {
  events: MockEvent[]
  /** What the next POST answers instead of saving: used for the 400 and 403 cases. */
  rejectCreate?: { status: number; message: string; code?: string }
  /** The bodies the page sent, parsed. */
  posted: Array<Record<string, unknown>>
  listStatus?: number
}

async function mockStaffEvents(page: Page, state: StaffMock) {
  await page.route(/\/smartrotom\/misiones\/events$/, (route) => {
    const request = route.request()
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS })
    if (request.method() === "GET") {
      return route.fulfill(state.listStatus && state.listStatus >= 400 ? envelope(state.listStatus, undefined, "nope") : envelope(200, state.events))
    }
    const body = JSON.parse(request.postData() ?? "{}") as Record<string, unknown>
    state.posted.push(body)
    if (state.rejectCreate) return route.fulfill(envelope(state.rejectCreate.status, undefined, state.rejectCreate.message, state.rejectCreate.code))
    const saved = mockEvent({
      id: state.events.length + 10,
      title: String(body.title),
      opensAt: String(body.opensAt),
      closesAt: String(body.closesAt),
      questIds: body.questIds as number[],
    })
    state.events = [saved, ...state.events]
    return route.fulfill(envelope(201, saved))
  })
}

test.describe("Misiones SL8 — event marks on the boards (in game)", () => {
  test.beforeEach(async ({ page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: FIXTURE_MISIONES })
    await page.setViewportSize({ width: 1280, height: 720 })
  })

  test("B-86: an open event marks its quests' papers with the band and the time left, and hangs its notice with the closing date", async ({ misionesPage, page }) => {
    await mockOpenEvents(page, [mockEvent()])
    await misionesPage.gotoTablon()
    const notice = misionesPage.eventNotice(EVENT_NAME)
    await expect(notice).toBeVisible()
    await expect(notice).toContainText("2 misiones de temporada")
    await expect(notice).toContainText(/Hasta el .+ · quedan \d+ d \d+ h/)
    for (const name of [ACTIVE_FIRST, OTHER_ACTIVE]) {
      const paper = misionesPage.questPaper(name)
      await expect(paper).toContainText(EVENT_NAME)
      await expect(misionesPage.eventChip(paper)).toContainText(/^Evento · \d+ d \d+ h$/)
    }
    // a quest outside the event looks as usual
    await expect(misionesPage.eventChip(misionesPage.questPaper("Vigente con tres"))).toHaveCount(0)
  })

  test("B-86: the same notice hangs on En ruta, with a way to the board", async ({ misionesPage, page }) => {
    await mockOpenEvents(page, [mockEvent()])
    await misionesPage.gotoEnRuta()
    const notice = misionesPage.eventNotice(EVENT_NAME)
    await expect(notice).toBeVisible()
    await notice.getByRole("link", { name: "Verlas" }).click()
    await expect(page).toHaveURL(/\/smartrotom\/misiones\/tablon$/)
  })

  test("B-86: the notices stop at two and count the rest", async ({ misionesPage, page }) => {
    await mockOpenEvents(page, [mockEvent({ id: 1, title: "Uno" }), mockEvent({ id: 2, title: "Dos" }), mockEvent({ id: 3, title: "Tres" })])
    await misionesPage.gotoTablon()
    await expect(page.locator("section[data-event-notice]")).toHaveCount(2)
    await expect(page.getByText("+1: Tres")).toBeVisible()
  })

  test("B-87: with no open event there is no notice and the papers look as usual", async ({ misionesPage, page }) => {
    await mockOpenEvents(page, [])
    await misionesPage.gotoTablon()
    await expect(misionesPage.questPaper(ACTIVE_FIRST)).toBeVisible()
    await expect(page.locator("section[data-event-notice]")).toHaveCount(0)
    await expect(page.getByText(/^Evento · /)).toHaveCount(0)
    await misionesPage.gotoEnRuta()
    await expect(misionesPage.enRutaHeading).toBeVisible()
    await expect(page.locator("section[data-event-notice]")).toHaveCount(0)
  })

  test("B-87: an event the server still lists after its closesAt (a stale cache) is not shown", async ({ misionesPage, page }) => {
    await mockOpenEvents(page, [mockEvent({ closesAt: hours(-1) }), mockEvent({ id: 2, title: "Cerrado", closed: true })])
    await misionesPage.gotoTablon()
    await expect(misionesPage.questPaper(ACTIVE_FIRST)).toBeVisible()
    await expect(page.locator("section[data-event-notice]")).toHaveCount(0)
    await expect(page.getByText(/^Evento · /)).toHaveCount(0)
  })
})

test.describe("Misiones SL8 — the staff page", () => {
  const QUEST_A = "Vigente sin objetivos"
  const QUEST_B = "Vigente con uno"

  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 })
    await mockMe(page, { status: 200, data: FIXTURE_MISIONES })
    await mockOpenEvents(page, [])
  })

  test("B-83: staff create an event with a title, dates and two quests, and it is listed with its dates", async ({ misionesPage, page }) => {
    await asStaff(page)
    const staff: StaffMock = { events: [], posted: [] }
    await mockStaffEvents(page, staff)
    await misionesPage.gotoEventos()
    await expect(misionesPage.eventosHeading).toBeVisible()
    await expect(misionesPage.railLink("Eventos")).toHaveAttribute("aria-current", "page")
    await misionesPage.newEventButton.click()
    await page.getByLabel("Nombre").fill("Cosecha de otoño")
    await misionesPage.eventQuestOption(QUEST_A).check()
    await misionesPage.eventQuestOption(QUEST_B).check()
    await misionesPage.eventSaveButton.click()
    await expect(misionesPage.eventRow("Cosecha de otoño")).toBeVisible()
    await expect(misionesPage.eventRow("Cosecha de otoño")).toContainText("2 misiones")
    await expect(misionesPage.eventRow("Cosecha de otoño")).toContainText("Próximo")
    // the body carries the quests as ids and the dates as ISO instants
    expect(staff.posted).toHaveLength(1)
    expect(staff.posted[0]).toMatchObject({ title: "Cosecha de otoño", questIds: [1, 2] })
    expect(String(staff.posted[0].opensAt)).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/)
    // and the mutation carries `server`, which MinecraftMiddleware requires on every non-GET
    expect(staff.posted[0]).toHaveProperty("server")
  })

  test("B-84: a player who opens the admin URL sees a plain not-allowed memo, no rail sign, and no staff request is made", async ({ misionesPage, page }) => {
    const staffRequests: string[] = []
    page.on("request", (request) => {
      if (/\/smartrotom\/misiones\/events$/.test(request.url())) staffRequests.push(request.method())
    })
    await misionesPage.gotoEventos()
    await expect(misionesPage.notAllowedMemo).toBeVisible()
    await expect(misionesPage.newEventButton).toHaveCount(0)
    await expect(misionesPage.railLink("Eventos")).toHaveCount(0)
    expect(staffRequests).toHaveLength(0)
  })

  test("B-84: a staff session the API refuses (403) gets the same memo, not a broken page", async ({ misionesPage, page }) => {
    await asStaff(page)
    await mockStaffEvents(page, { events: [], posted: [], listStatus: 403 })
    await misionesPage.gotoEventos()
    await expect(misionesPage.notAllowedMemo).toBeVisible()
    await expect(misionesPage.newEventButton).toHaveCount(0)
  })

  test("B-85: a quest already in another open event is refused on the field, naming the quests, and nothing is saved", async ({ misionesPage, page }) => {
    await asStaff(page)
    const staff: StaffMock = {
      events: [mockEvent({ id: 3, title: "Ya abierto" })],
      posted: [],
      rejectCreate: { status: 409, message: "questIds: quests 1 already sit in another open event", code: "MISIONES_EVENT_QUESTS_OVERLAP" },
    }
    await mockStaffEvents(page, staff)
    await misionesPage.gotoEventos()
    await misionesPage.newEventButton.click()
    await page.getByLabel("Nombre").fill("Solapado")
    await misionesPage.eventQuestOption(QUEST_A).check()
    await misionesPage.eventSaveButton.click()
    const message = misionesPage.eventForm.getByRole("alert").filter({ hasText: "ya está en otro evento abierto en esas fechas" })
    await expect(message).toBeVisible()
    await expect(message).toContainText(`«${QUEST_A}»`)
    // the message sits with the quests field, which is the one marked invalid and holds focus
    await expect(misionesPage.eventForm.getByLabel("Buscar misión")).toHaveAttribute("aria-invalid", "true")
    await expect(misionesPage.eventForm).toBeVisible()
    await expect(misionesPage.eventRow("Solapado")).toHaveCount(0)
  })

  test("B-85: a closing time before the opening time is refused on its field", async ({ misionesPage, page }) => {
    await asStaff(page)
    const staff: StaffMock = {
      events: [],
      posted: [],
      rejectCreate: { status: 400, message: "closesAt debe ser posterior a opensAt" },
    }
    await mockStaffEvents(page, staff)
    await misionesPage.gotoEventos()
    await misionesPage.newEventButton.click()
    await page.getByLabel("Nombre").fill("Al revés")
    await misionesPage.eventQuestOption(QUEST_A).check()
    await misionesPage.eventSaveButton.click()
    await expect(misionesPage.eventForm.getByLabel("Cierra")).toHaveAttribute("aria-invalid", "true")
    await expect(misionesPage.eventForm.getByRole("alert").filter({ hasText: "El cierre debe ser posterior a la apertura" })).toBeVisible()
  })
})

/**
 * SL9: the website's quest controls. /me and the action route are mocked after the API contract:
 * 200 {questId, status} on success, 409 refused, 422 MISIONES_PLAYER_OFFLINE or not allowed, in the
 * `{success, statusCode, data|message, code}` envelope. A successful action flips the quest in the
 * mocked /me, so the refetch is what shows the new state.
 */
const SL9_AVAILABLE = "Disponible con uno" // id 7, AVAILABLE
const SL9_NPC = "Lista con el PNJ" // id 4, ACTIVE, objectives met, completion Npc
const SL9_INSTANT = "Lista al instante" // id 5, ACTIVE, objectives met, completion Instant

async function mockQuestActions(page: Page, options: { fail?: { status: number; code?: string; message?: string } } = {}) {
  const quests = FIXTURE_MISIONES.quests.map((quest) => ({ ...quest }))
  const calls: string[] = []
  await page.route(/\/smartrotom\/misiones\/me$/, (route) => {
    if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS })
    return route.fulfill(envelope(200, { ...FIXTURE_MISIONES, quests }))
  })
  await page.route(/\/smartrotom\/misiones\/me\/(\d+)\/(accept|abandon|finish)$/, (route) => {
    const request = route.request()
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers: CORS })
    const [, id, action] = request.url().match(/me\/(\d+)\/(accept|abandon|finish)$/)!
    calls.push(`${action}:${id}`)
    if (options.fail) {
      const { status, code, message } = options.fail
      return route.fulfill({ ...envelope(status, undefined, message ?? "nope"), body: JSON.stringify({ statusCode: status, success: false, message: message ?? "nope", ...(code ? { code } : {}) }) })
    }
    const quest = quests.find((q) => q.id === Number(id))!
    quest.status = (action === "accept" ? "ACTIVE" : action === "finish" ? "COMPLETED" : "AVAILABLE") as typeof quest.status
    return route.fulfill(envelope(200, { questId: quest.id, status: quest.status }))
  })
  return calls
}

test.describe("Misiones SL9 — quest controls on the website", () => {
  test("B-91: Aceptar on an available quest makes it active after the refetch of /me", async ({ misionesPage, page }) => {
    const calls = await mockQuestActions(page)
    await misionesPage.gotoTablon()
    await misionesPage.questPaper(SL9_AVAILABLE).click()
    const letter = misionesPage.letter(SL9_AVAILABLE)
    await expect(letter).toBeVisible()
    await misionesPage.questAction("Aceptar").click()
    await expect(misionesPage.actionNote).toHaveText(/Misión aceptada/)
    expect(calls).toEqual(["accept:7"])
    await expect(misionesPage.questAction("Aceptar")).toHaveCount(0)
    await expect(misionesPage.questAction("Abandonar")).toBeVisible()
  })

  test("B-92: an active Npc quest with objectives met offers Abandonar, no Terminar, and says it is handed in in person", async ({ misionesPage, page }) => {
    await mockQuestActions(page)
    await misionesPage.gotoTablon("4")
    await expect(misionesPage.letter(SL9_NPC)).toBeVisible()
    await expect(misionesPage.questAction("Abandonar")).toBeVisible()
    await expect(misionesPage.questAction("Terminar")).toHaveCount(0)
    await expect(misionesPage.letter(SL9_NPC).getByText(/Desde aquí solo puedes abandonarla/)).toBeVisible()
  })

  test("B-93: Terminar on an active Instant quest with objectives met completes it after the refetch", async ({ misionesPage, page }) => {
    const calls = await mockQuestActions(page)
    await misionesPage.gotoTablon("5")
    await expect(misionesPage.letter(SL9_INSTANT)).toBeVisible()
    await expect(misionesPage.letter(SL9_INSTANT).getByText("Termínala aquí o en el juego")).toBeVisible()
    await expect(misionesPage.letter(SL9_INSTANT).getByText("Se completa sola")).toHaveCount(0)
    await misionesPage.questAction("Terminar").click()
    await expect(misionesPage.actionNote).toHaveText(/Misión terminada/)
    expect(calls).toEqual(["finish:5"])
    await expect(misionesPage.questAction("Terminar")).toHaveCount(0)
    await expect(misionesPage.questAction("Abandonar")).toHaveCount(0)
  })

  test("Abandonar asks first: Esc keeps the quest and returns focus, a yes abandons it", async ({ misionesPage, page }) => {
    const calls = await mockQuestActions(page)
    await misionesPage.gotoTablon("5")
    await misionesPage.questAction("Abandonar").click()
    await expect(misionesPage.abandonConfirm).toBeVisible()
    await expect(page.getByRole("button", { name: "Conservarla" })).toBeFocused()
    await page.keyboard.press("Escape")
    await expect(misionesPage.abandonConfirm).toHaveCount(0)
    await expect(misionesPage.letter(SL9_INSTANT)).toBeVisible()
    await expect(misionesPage.questAction("Abandonar")).toBeFocused()
    expect(calls).toEqual([])
    await misionesPage.questAction("Abandonar").click()
    await page.getByRole("button", { name: "Sí, abandonar" }).click()
    await expect(misionesPage.actionNote).toHaveText(/Misión abandonada/)
    expect(calls).toEqual(["abandon:5"])
  })

  test("B-94: a player who is not online sees the enter-the-server memo; nothing retries and the quest stays available", async ({ misionesPage, page }) => {
    const calls = await mockQuestActions(page, { fail: { status: 422, code: "MISIONES_PLAYER_OFFLINE", message: "Entra al servidor para gestionar tus misiones desde aquí." } })
    await misionesPage.gotoTablon("7")
    await expect(misionesPage.letter(SL9_AVAILABLE)).toBeVisible()
    await misionesPage.questAction("Aceptar").click()
    await expect(misionesPage.actionNote).toContainText("Entra para gestionar tus misiones")
    await expect(misionesPage.questAction("Aceptar")).toBeVisible()
    await page.waitForTimeout(500)
    expect(calls).toEqual(["accept:7"])
  })

  test("a refused action gets fixed copy per status, never the server's text", async ({ misionesPage, page }) => {
    await mockQuestActions(page, { fail: { status: 409, message: "raw server text that must not show" } })
    await misionesPage.gotoTablon("7")
    await misionesPage.questAction("Aceptar").click()
    await expect(misionesPage.actionNote).toContainText("ya no está en ese estado")
    await expect(page.getByText("raw server text that must not show")).toHaveCount(0)
  })
})

test.describe("Misiones SL9 — no quest controls in game", () => {
  test("the letter has no Aceptar, Abandonar or Terminar in game (A17)", async ({ misionesPage, page }) => {
    const mc = await linkedAccount(page)
    await mockMcef(page, { GET_USER_DATA: { ...FIXTURE_USER_DATA, ...mc }, getMisiones: FIXTURE_MISIONES })
    await misionesPage.gotoTablon("5")
    await expect(misionesPage.letter(SL9_INSTANT)).toBeVisible()
    for (const label of ["Aceptar", "Abandonar", "Terminar"] as const) await expect(misionesPage.questAction(label)).toHaveCount(0)
  })
})
