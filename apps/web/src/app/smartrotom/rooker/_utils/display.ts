/**
 * The reader's display preferences — Rooker's "Pantalla" panel.
 *
 * The load-bearing rule: **an app never owns light/dark.** That comes from the single
 * platform picker (`useRotomMode()`) and rides `data-theme` on the scope root. What
 * Rooker owns is what the platform has no opinion about: the style, the ink, how dense
 * the timeline reads and how many reactions a trino offers.
 *
 * Each preference is one static attribute on `.rk-app` (see the Rooker plugin in
 * tailwind.config.ts): a class name built from a value would never compile.
 */

/** Plumaje is the new look; Clásico is the familiar blue, round and system-font one. */
export type RookerStyle = "plumaje" | "clasico"

export const INK_IDS = ["amarillo", "azul", "menta", "rosa", "naranja"] as const
export type RookerInk = (typeof INK_IDS)[number]

export type RookerDensity = "comodo" | "compacto"
/** `solo` collapses the five reactions down to a plain Me gusta. */
export type RookerReactions = "cinco" | "solo"

export interface RookerDisplay {
  style: RookerStyle
  ink: RookerInk
  density: RookerDensity
  reactions: RookerReactions
}

/**
 * The five inks: the accent, and the ink that sits ON it. Used where a swatch has to
 * be drawn (Pantalla); the scope root takes the same values from the Tailwind plugin.
 */
export const INKS: Record<RookerInk, { hex: string; fg: string }> = {
  amarillo: { hex: "#ffc933", fg: "#1b1300" },
  azul: { hex: "#1d9bf0", fg: "#0f1419" },
  menta: { hex: "#3fd6a0", fg: "#04241a" },
  rosa: { hex: "#ff8fb8", fg: "#33081c" },
  naranja: { hex: "#ff9340", fg: "#2b1200" },
}

/** What a reader who never touched Pantalla sees, per style. Choosing a style resets the ink to this one. */
export const DISPLAY_DEFAULTS: Record<RookerStyle, RookerDisplay> = {
  plumaje: { style: "plumaje", ink: "amarillo", density: "comodo", reactions: "cinco" },
  clasico: { style: "clasico", ink: "azul", density: "comodo", reactions: "cinco" },
}

export const DISPLAY_KEY = "rooker.display.v2"
/** The pre-redesign key. Read once, mapped, never written again. */
export const DISPLAY_KEY_V1 = "rooker.display"

const isStyle = (v: unknown): v is RookerStyle => v === "plumaje" || v === "clasico"
const isInk = (v: unknown): v is RookerInk => (INK_IDS as readonly unknown[]).includes(v)
const isDensity = (v: unknown): v is RookerDensity => v === "comodo" || v === "compacto"
const isReactions = (v: unknown): v is RookerReactions => v === "cinco" || v === "solo"

/**
 * The defaults for a reader with nothing stored. In the Minecraft window the timeline
 * starts compact: the usable area is 854x432 and every row counts.
 */
export function defaultDisplay(inGame: boolean): RookerDisplay {
  return { ...DISPLAY_DEFAULTS.plumaje, density: inGame ? "compacto" : "comodo" }
}

/**
 * Maps the pre-redesign preferences onto the new model. Only what still exists
 * survives: verde becomes menta, morado (which has no equivalent) falls back to the
 * default ink, and the font, the card style and the which-dark switch are dropped.
 * Anything unreadable gives the defaults — never a thrown error on mount.
 */
export function migrateDisplay(v1: unknown, inGame = false): RookerDisplay {
  const out = defaultDisplay(inGame)
  if (!v1 || typeof v1 !== "object") return out
  const old = v1 as Record<string, unknown>
  if (old.accent === "verde") out.ink = "menta"
  else if (isInk(old.accent)) out.ink = old.accent
  if (isDensity(old.density)) out.density = old.density
  if (old.reactions === "simple") out.reactions = "solo"
  return out
}

/**
 * Reads the stored v2 value. Fields that are missing or unknown fall back to the
 * defaults one by one, so a preference added later never lands undefined on an
 * existing reader. Returns null for an absent or corrupt value.
 */
export function parseDisplay(raw: string | null, inGame = false): RookerDisplay | null {
  if (!raw) return null
  try {
    const saved = JSON.parse(raw) as Record<string, unknown> | null
    if (!saved || typeof saved !== "object") return null
    const style = isStyle(saved.style) ? saved.style : "plumaje"
    const base = { ...DISPLAY_DEFAULTS[style], density: inGame ? "compacto" : "comodo" } as RookerDisplay
    return {
      style,
      ink: isInk(saved.ink) ? saved.ink : base.ink,
      density: isDensity(saved.density) ? saved.density : base.density,
      reactions: isReactions(saved.reactions) ? saved.reactions : base.reactions,
    }
  } catch {
    return null
  }
}

/**
 * Resolves what to paint from the two storage keys: v2 wins, else v1 is mapped, else the
 * defaults. Pure so it can be tested without a DOM.
 *
 * A mapped v1 is deliberately NOT written back as v2 on mount: the first hydrate runs
 * before the Minecraft window is detected, so writing it would freeze `comodo` for a
 * reader who never chose a density. The v1 key is simply read again each time, with the
 * in-game default applied, until the reader changes something in Pantalla (which writes v2).
 */
export function resolveStoredDisplay(v2: string | null, v1: string | null, inGame: boolean): RookerDisplay {
  const current = parseDisplay(v2, inGame)
  if (current) return current
  if (v1) {
    try {
      return migrateDisplay(JSON.parse(v1), inGame)
    } catch {
      // Corrupt v1: fall through to the defaults.
    }
  }
  return defaultDisplay(inGame)
}
