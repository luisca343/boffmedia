import { type Locator, type Page } from "@playwright/test"
import { BasePage } from "../base.page"

export const EN_RUTA_PATH = "/smartrotom/misiones"
export const TABLON_PATH = "/smartrotom/misiones/tablon"
export const ARCHIVO_PATH = "/smartrotom/misiones/archivo"
/** Retired by SL2: permanent redirects to the matching Archivo tab. */
export const BITACORA_PATH = "/smartrotom/misiones/bitacora"
export const MOCHILA_PATH = "/smartrotom/misiones/mochila"
export const TRAMA_PATH = "/smartrotom/misiones/trama"

export const ARCHIVO_TABS = ["personajes", "botin", "historial"] as const
export type ArchivoTab = (typeof ARCHIVO_TABS)[number]

/** A quest's own page, by id (`missionHref`). */
export const missionPath = (id: number | string) => `/smartrotom/misiones/mision/${id}`
/** A giver's own page, by key: entity uuid or `d<dialogId>` (`characterHref`). */
export const characterPath = (key: string) => `/smartrotom/misiones/personaje/${encodeURIComponent(key)}`

/**
 * Misiones: En ruta (index) + El Tablón (/tablon) + the letter (SL1); Archivo with
 * three tags, a misión page per quest and a personaje page per giver (SL2); La Trama
 * with its wall, stacked view and next-step strip (SL3).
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

  /** Kept for callers that still say `goto()`: the index route. */
  async goto() {
    await this.gotoEnRuta()
  }
}
