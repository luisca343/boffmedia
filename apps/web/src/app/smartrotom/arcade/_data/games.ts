import type { ArTone } from "../_components/ui"

/** The hue a screen that has not been redesigned yet still passes to CabinetFrame (ignored there; goes away with the last of them in SL7). */
export type GameAccent = Extract<ArTone, "cyan" | "magenta" | "violet" | "amber" | "lime">

/** One cell of a cabinet's painted screen: a full literal class (so Tailwind sees it) and its glyph. */
export type ScreenCell = readonly [cls: string, text?: string]

export interface ArcadeGame {
  id: string
  titleKey: string
  taglineKey: string
  categoryKey: string
  href: string
  /** Another SmartRotom app: it opens apart and gets a "Se abre aparte" lamp instead of a score. */
  external?: boolean
  /** The literal paint classes: the cabinet body and its screen grid. */
  cabinetClass: string
  screenClass: string
  /** The screen's cells, row by row. */
  cells: readonly ScreenCell[]
  /** The control deck under the screen, one literal class per control. */
  controls: readonly string[]
  /** Hue the games not yet redesigned still pass to CabinetFrame; goes away with SL7. */
  accent: GameAccent
  /**
   * The unit of the game's marca ("intentos" for Squirdle). `undefined` until the game
   * keeps a reto and a mark in the local store: no lamp and no counter are drawn without it,
   * and a game that has one is stored under its own `id` (a `RetoGame`).
   */
  retoUnit?: RetoUnit
}

export type RetoUnit = "intentos" | "monedas" | "tiempo" | "movimientos"

/**
 * The cabinet library: editorial content the arcade owns (title, blurb, category, painted
 * screen), not user data, since there is no games endpoint. Records and lamps appear only
 * when a game keeps a real reto in the local store (Squirdle SL5, Gira Voltorb SL6, the rest SL7). See docs/smartrotom/deferred/arcade.md.
 */
export const GAMES: ArcadeGame[] = [
  {
    id: "squirdle",
    titleKey: "games.squirdle.title",
    taglineKey: "games.squirdle.tagline",
    categoryKey: "categories.palabras",
    href: "/smartrotom/arcade/squirdle",
    cabinetClass: "ar-cab-squirdle",
    screenClass: "ar-scr-g ar-g53",
    cells: [
      ["ar-q0"], ["ar-q1"], ["ar-q0", "▲"], ["ar-q0"], ["ar-q0", "▼"],
      ["ar-q3"], ["ar-q0", "▲"], ["ar-q3"], ["ar-q1"], ["ar-q0", "▼"],
      ["ar-q3"], ["ar-q3"], ["ar-q3"], ["ar-q3"], ["ar-q3"],
    ],
    controls: ["ar-ky", "ar-ky", "ar-ky", "ar-ky", "ar-ky", "ar-ky", "ar-ky"],
    accent: "cyan",
    retoUnit: "intentos",
  },
  {
    id: "voltorb",
    titleKey: "games.voltorb.title",
    taglineKey: "games.voltorb.tagline",
    categoryKey: "categories.riesgo",
    href: "/smartrotom/arcade/voltorb",
    cabinetClass: "ar-cab-voltorb",
    screenClass: "ar-scr-g ar-g44",
    cells: [
      ["ar-qc"], ["ar-qf", "2"], ["ar-qc"], ["ar-qc"],
      ["ar-qc"], ["ar-qc"], ["ar-qf", "3"], ["ar-qc"],
      ["ar-qf", "1"], ["ar-qc"], ["ar-qc"], ["ar-qx", "✹"],
      ["ar-qc"], ["ar-qc"], ["ar-qf", "2"], ["ar-qc"],
    ],
    controls: ["ar-stick", "ar-bt ar-bt-r", "ar-bt ar-bt-y"],
    accent: "magenta",
    retoUnit: "monedas",
  },
  {
    id: "typedoku",
    titleKey: "games.typedoku.title",
    taglineKey: "games.typedoku.tagline",
    categoryKey: "categories.logica",
    href: "/smartrotom/arcade/typedoku",
    cabinetClass: "ar-cab-typedoku",
    screenClass: "ar-scr-g ar-g33",
    cells: [
      ["ar-ty0", "FU"], ["ar-ty1", "AG"], ["ar-ty2", "PL"],
      ["ar-ty1", "AG"], ["ar-q0"], ["ar-ty0", "FU"],
      ["ar-ty2", "PL"], ["ar-ty0", "FU"], ["ar-q0"],
    ],
    controls: ["ar-bt ar-bt-r", "ar-bt ar-bt-b", "ar-bt ar-bt-g", "ar-bt ar-bt-y"],
    accent: "cyan",
  },
  {
    id: "puzle",
    titleKey: "games.puzle.title",
    taglineKey: "games.puzle.tagline",
    categoryKey: "categories.logica",
    href: "/smartrotom/arcade/puzle",
    cabinetClass: "ar-cab-puzle",
    screenClass: "ar-scr-g ar-g33 ar-pzs",
    cells: [
      ["ar-pzm ar-pz1"], ["ar-pzm ar-pz2"], ["ar-pzm ar-pz3"],
      ["ar-pzm ar-pz4"], ["ar-pzm ar-pz6"], ["ar-q9"],
      ["ar-pzm ar-pz7"], ["ar-pzm ar-pz5"], ["ar-pzm ar-pz8"],
    ],
    controls: ["ar-dp", "ar-bt ar-bt-r"],
    accent: "lime",
  },
  {
    id: "mina",
    titleKey: "games.mina.title",
    taglineKey: "games.mina.tagline",
    categoryKey: "categories.aventura",
    href: "/smartrotom/mina",
    external: true,
    cabinetClass: "ar-cab-mina",
    screenClass: "ar-scr-g ar-g43",
    cells: [
      ["ar-q4"], ["ar-q5"], ["ar-q4"], ["ar-q4"],
      ["ar-q5"], ["ar-qg", "◆"], ["ar-q4"], ["ar-q5"],
      ["ar-q4"], ["ar-q4"], ["ar-q5"], ["ar-qg", "◆"],
    ],
    controls: ["ar-stick", "ar-bt ar-bt-p"],
    accent: "amber",
  },
]
