import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export const EN_RUTA_PATH = "/smartrotom/misiones"
export const TABLON_PATH = "/smartrotom/misiones/tablon"
export const ARCHIVO_PATH = "/smartrotom/misiones/archivo"
/** Retired by SL2: permanent redirects to the matching Archivo tab. */
export const BITACORA_PATH = "/smartrotom/misiones/bitacora"
export const MOCHILA_PATH = "/smartrotom/misiones/mochila"
export const TRAMA_PATH = "/smartrotom/misiones/trama"
export const MAPA_PATH = "/smartrotom/misiones/mapa"
export const MAZMORRA_PATH = "/smartrotom/misiones/mazmorra"
/** SL8: the staff page for event missions (WINGULL2_ADMIN). */
export const EVENTOS_PATH = "/smartrotom/misiones/admin"

export const ARCHIVO_TABS = ["personajes", "botin", "historial"] as const
export type ArchivoTab = (typeof ARCHIVO_TABS)[number]

/** A quest's own page, by id (`missionHref`). */
export const missionPath = (id: number | string) => `/smartrotom/misiones/mision/${id}`
/** A giver's own page, by key: entity uuid or `d<dialogId>` (`characterHref`). */
export const characterPath = (key: string) => `/smartrotom/misiones/personaje/${encodeURIComponent(key)}`
/** The map centred on a giver (`?npc=<key>`) or on a quest's giver (`?quest=<id>`) — `mapHref`. */
export const mapPath = (target: { npc: string } | { quest: number | string }) =>
  "npc" in target ? `${MAPA_PATH}?npc=${encodeURIComponent(target.npc)}` : `${MAPA_PATH}?quest=${target.quest}`

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/**
 * Misiones: En ruta (index) + El Tablón (/tablon) + the letter (SL1); Archivo with
 * three tags, a misión page per quest and a personaje page per giver (SL2); La Trama
 * with its wall, stacked view and next-step strip (SL3); Mapa del Reino with giver pins,
 * the cartouche and its world switch, and «Ver en el mapa» on every page that names a giver (SL4);
 * La Mazmorra with the ranking on the chalk slate, «Tu marca» and «Tus últimas partidas» (SL5).
 */
export class MisionesPage extends BasePage {
  readonly heading: Locator
  readonly enRutaHeading: Locator
  readonly tablonHeading: Locator
  readonly rail: Locator
  readonly searchInput: Locator
  readonly notOnBoardSlip: Locator
  readonly waypointButton: Locator
  readonly archivoHeading: Locator
  /** archivo.tabsLabel: the three hanging tags. */
  readonly archivoTabs: Locator
  /** misiones.personaje.notFound */
  readonly characterNotFoundSlip: Locator
  /** La Trama: the title sign, the wall (wide), the picks (stacked) and the strip. */
  readonly tramaHeading: Locator
  readonly wall: Locator
  readonly picks: Locator
  readonly strip: Locator
  /** Mapa del Reino: the title sign, the map frame (mapa.mapLabel), the cartouche and the unknown-id slip. */
  readonly mapaHeading: Locator
  readonly mapFrame: Locator
  readonly legend: Locator
  readonly notOnMapSlip: Locator
  /** mapa.link — «Ver en el mapa» on En ruta, the letter, the misión and the personaje pages. */
  readonly mapLink: Locator
  /** La Mazmorra: the title sign, the slate (mazmorra.leaderboard.label), the record plaque, the runs sheet and the no-runs memo. */
  readonly mazmorraHeading: Locator
  readonly slate: Locator
  readonly recordHeading: Locator
  readonly runsHeading: Locator
  readonly noRunsMemo: Locator
  /** SL6, outside the game: states.readOnly, errors.unlinked, the torn notice (states.errorTitle) and «Volver a leer». */
  readonly readOnlyMemo: Locator
  readonly unlinkedMemo: Locator
  readonly signedOutMemo: Locator
  readonly tornNotice: Locator
  readonly retryButton: Locator
  /** SL7: the papers pinned to En ruta, the replace prompt a fourth pin opens, and the key the pins live under. */
  readonly trackedPapers: Locator
  readonly replaceDialog: Locator
  /** SL8: the staff page (eventsAdmin.*): its sign, the not-allowed memo, the ledger, the form and its controls. */
  readonly eventosHeading: Locator
  readonly notAllowedMemo: Locator
  readonly newEventButton: Locator
  readonly eventLedger: Locator
  readonly eventForm: Locator
  readonly eventSaveButton: Locator

  constructor(page: Page) {
    super(page)
    this.heading = page.getByRole("heading", { level: 1 })
    this.enRutaHeading = page.getByRole("heading", { level: 1, name: "En ruta" })
    this.tablonHeading = page.getByRole("heading", { level: 1, name: "El Tablón" })
    // sideRail.ariaLabel
    this.rail = page.getByRole("navigation", { name: "Secciones del Gremio de Exploradores" })
    this.searchInput = page.getByLabel("Buscar en el tablón")
    this.notOnBoardSlip = page.getByText("No está en el tablón")
    this.waypointButton = page.getByRole("button", { name: "Marcar en el minimapa" })
    this.archivoHeading = page.getByRole("heading", { level: 1, name: "Archivo" })
    this.archivoTabs = page.getByRole("navigation", { name: "Secciones del Archivo" })
    this.characterNotFoundSlip = page.getByText("Ese personaje no está en el archivo")
    this.tramaHeading = page.getByRole("heading", { level: 1, name: "La Trama" })
    // threadWall.wallLabel, threadWall.pickLabel, trama.stripLabel
    this.wall = page.getByRole("group", { name: "Muro de hilos" })
    this.picks = page.getByRole("group", { name: "Elegir un aviso de la trama" })
    this.strip = page.getByRole("region", { name: "Qué puedes hacer con el aviso elegido" })
    this.mapaHeading = page.getByRole("heading", { level: 1, name: "Mapa del Reino" })
    this.mapFrame = page.getByRole("region", { name: /^Mapa del Reino:/ })
    this.legend = page.getByRole("group", { name: "Leyenda del mapa" })
    this.notOnMapSlip = page.getByText("Ese lugar no está en el mapa.")
    this.mapLink = page.locator("main").getByRole("link", { name: "Ver en el mapa" })
    this.mazmorraHeading = page.getByRole("heading", { level: 1, name: "La Mazmorra" })
    this.slate = page.getByRole("region", { name: "Clasificación" })
    this.recordHeading = page.getByRole("heading", { name: "Tu marca" })
    this.runsHeading = page.getByRole("heading", { name: "Tus últimas partidas" })
    this.noRunsMemo = page.getByText(/Aún no has bajado a la mazmorra/).filter({ visible: true })
    this.readOnlyMemo = page.getByText(/^Solo lectura · leído a las /)
    this.unlinkedMemo = page.getByRole("status").filter({ hasText: "Abre Misiones una vez desde dentro del juego" })
    this.signedOutMemo = page.getByRole("status").filter({ hasText: "Inicia sesión para ver tus encargos aquí" })
    this.tornNotice = page.getByRole("alert").filter({ hasText: "Nadie responde en la posada" })
    this.retryButton = page.getByRole("button", { name: "Volver a leer" })
    // The papers are `article`s inside the cork board; «También a medias» rows are list items, not articles.
    this.trackedPapers = page.locator("main.ms-cork").getByRole("article")
    // replaceTracked.title
    this.replaceDialog = page.getByRole("dialog", { name: "Ya hay tres clavadas" })
    this.eventosHeading = page.getByRole("heading", { level: 1, name: "Eventos" })
    this.notAllowedMemo = page.getByRole("status").filter({ hasText: "Esta hoja es solo para el personal del gremio" })
    this.newEventButton = page.getByRole("button", { name: "Nuevo evento" })
    this.eventLedger = page.getByRole("region", { name: "Libro de eventos" })
    this.eventForm = page.locator("form").filter({ has: page.getByLabel("Nombre") })
    this.eventSaveButton = page.getByRole("button", { name: "Guardar", exact: true })
  }

  /** An event notice on En ruta or El Tablón (`EventNotices`), found by the event's name. */
  eventNotice(title: string) {
    return this.page.locator("section[data-event-notice]").filter({ has: this.page.getByRole("heading", { name: title }) })
  }

  /** The «Evento · <time left>» chip on a board paper. */
  eventChip(paper: Locator) {
    return paper.getByText(/^Evento · /)
  }

  /** The row of an event in the staff ledger, by its name. */
  eventRow(title: string) {
    return this.eventLedger.getByRole("listitem").filter({ hasText: title })
  }

  /** A quest's checkbox in the event form's picker, by the quest's name. */
  eventQuestOption(name: string) {
    return this.eventForm.getByRole("checkbox", { name: new RegExp(`^${escapeRegExp(name)}`) })
  }

  async gotoEventos() {
    await this.page.goto(EVENTOS_PATH)
  }

  /** «Desclavar» on a tracked paper: an icon button named «Desclavar «<quest>» de En ruta» (enRuta.release). */
  releaseButton(quest: string) {
    return this.page.getByRole("button", { name: `Desclavar «${quest}» de En ruta` })
  }

  /** «Clavar» on a «También a medias» row, found by the quest's title link. */
  pinRowButton(quest: string) {
    return this.page
      .locator("main.ms-cork li")
      .filter({ has: this.page.getByRole("link", { name: quest, exact: true }) })
      .getByRole("button", { name: "Clavar", exact: true })
  }

  /** What `misiones:tracked` holds right now: a JSON array of ids since SL7, a bare id before. */
  trackedStorage() {
    return this.page.evaluate(() => localStorage.getItem("misiones:tracked"))
  }

  /** Seeds `misiones:tracked` once, before the app reads it; later navigations keep what the app wrote. */
  async seedTracked(value: string) {
    await this.page.addInitScript((raw) => {
      if (!sessionStorage.getItem("misiones:seeded")) {
        localStorage.setItem("misiones:tracked", raw)
        sessionStorage.setItem("misiones:seeded", "1")
      }
    }, value)
  }

  /** The runs on «Tus últimas partidas»: one list item per run. */
  get runRows() {
    return this.page.locator("section", { has: this.runsHeading }).getByRole("listitem")
  }

  async gotoMazmorra() {
    await this.page.goto(MAZMORRA_PATH)
  }

  /** A rail sign by its label (sideRail.tabs.*.label). */
  railLink(label: string) {
    return this.rail.getByRole("link", { name: label, exact: true })
  }

  /** A paper on the board: a button whose accessible name starts with the quest's title. */
  questPaper(name: string) {
    return this.page.getByRole("button", { name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) })
  }

  /** The open letter: a dialog named after the quest. */
  letter(name: string) {
    return this.page.getByRole("dialog", { name })
  }

  /** SL9: Aceptar, Abandonar or Terminar inside the open letter (misiones.actions.*.label). */
  questAction(label: "Aceptar" | "Abandonar" | "Terminar") {
    return this.page.getByRole("dialog").getByRole("button", { name: label, exact: true })
  }

  /** SL9: the inline «¿Abandonar «<quest>»?» confirm inside the letter. */
  get abandonConfirm() {
    return this.page.getByRole("dialog").getByRole("group", { name: /^¿Abandonar «/ })
  }

  /** SL9: the letter's one live region for action outcomes (success lines and failure memos). */
  get actionNote() {
    return this.page.getByRole("dialog").locator("p[tabindex='-1'][role='status'], p[tabindex='-1'][role='alert']")
  }

  async gotoEnRuta() {
    await this.page.goto(EN_RUTA_PATH)
  }

  async gotoTablon(quest?: string) {
    await this.page.goto(quest == null ? TABLON_PATH : `${TABLON_PATH}?quest=${quest}`)
  }

  /** An Archivo tag by its label (archivo.tabs.*): Personajes, Botín, Historial. */
  archivoTab(label: string) {
    return this.archivoTabs.getByRole("link", { name: new RegExp(`^${label}`) })
  }

  /** The heading of the misión or personaje page: the quest's or giver's name on the sign. */
  pageHeading(name: string) {
    return this.page.getByRole("heading", { level: 1, name })
  }

  /** A link in the main board area by its visible name (quest title, giver, «Completa …»). */
  boardLink(name: string | RegExp) {
    return this.page.locator("main").getByRole("link", { name })
  }

  async gotoArchivo(tab?: string) {
    await this.page.goto(tab == null ? ARCHIVO_PATH : `${ARCHIVO_PATH}?tab=${tab}`)
  }

  async gotoMision(id: number | string) {
    await this.page.goto(missionPath(id))
  }

  async gotoPersonaje(key: string) {
    await this.page.goto(characterPath(key))
  }

  async gotoTrama() {
    await this.page.goto(TRAMA_PATH)
  }

  /** A paper on the wall: the pressable part of its card, named after the quest. */
  wallCard(name: string) {
    return this.wall.getByRole("button", { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) })
  }

  /** A paper in the stacked view's pick list. */
  pick(name: string) {
    return this.picks.getByRole("button", { name })
  }

  async gotoMapa(target?: { npc: string } | { quest: number | string }) {
    await this.page.goto(target == null ? MAPA_PATH : mapPath(target))
  }

  /**
   * A giver's pin on the map: a button named «<giver>, N misiones[, en ruta]» (mapa.pin /
   * mapa.pinTracked). Pass `pressed` to pick the selected one when a giver stands in two places.
   */
  mapPin(name: string, options: { pressed?: boolean } = {}) {
    return this.mapFrame.getByRole("button", { name: new RegExp(`^${escapeRegExp(name)}, \\d+ misi`), ...options })
  }

  /** Every pin that is currently selected. */
  get selectedPins() {
    return this.mapFrame.getByRole("button", { name: /, \d+ misi/, pressed: true })
  }

  /** The paper that opens on a selected pin: a region named after the giver. */
  pinCard(name: string) {
    return this.mapFrame.getByRole("region", { name, exact: true })
  }

  /** A world in the cartouche's switch (misiones.enRuta.worlds.*). */
  worldButton(name: string) {
    return this.legend.getByRole("button", { name, exact: true })
  }

  /** Kept for callers that still say `goto()`: the index route. */
  async goto() {
    await this.gotoEnRuta()
  }
}
