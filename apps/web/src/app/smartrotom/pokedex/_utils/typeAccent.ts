import type { CSSProperties } from "react"
import { TYPE_COLORS } from "./typeColors"

/**
 * Type-reactive accent for the Pokédex chrome (sidebar + entry header).
 *
 * The entry page sets `--pk-accent` / `--pk-accent-2` on its root wrapper and every
 * descendant — the sidebar included — reads them through `var(--pk-accent, …)`.
 * Pages without a Pokémon never set them and fall back to `pk-primary-400`.
 * The properties are registered as `<color>` in `DexChromeStyles`, which is what
 * lets a change between entries cross-fade instead of snapping.
 */
export const DEFAULT_ACCENT = "#fb923c" // pk-primary-400

export type Accent = { primary: string; secondary: string }

export function resolveAccent(types?: readonly (string | undefined)[] | null): Accent {
  const primary = (types?.[0] && TYPE_COLORS[types[0]]) || DEFAULT_ACCENT
  const secondary = (types?.[1] && TYPE_COLORS[types[1]]) || primary
  return { primary, secondary }
}

function channel(value: number): number {
  const s = value / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/** WCAG relative luminance of a `#rgb` / `#rrggbb` colour (0 for anything unparsable). */
export function relativeLuminance(hex: string): number {
  const raw = hex.replace("#", "")
  const full = raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw.slice(0, 6)
  const n = Number.parseInt(full, 16)
  if (Number.isNaN(n)) return 0
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
}

const INK_DARK = "#0b111c"
const INK_LIGHT = "#ffffff"

/**
 * Text colour for something painted IN the accent (a filled pill, a badge). Picks
 * whichever ink has the higher contrast ratio, so Electric / Ice / Normal get dark
 * text and Ghost / Dark / Dragon get white.
 */
export function inkOn(hex: string): string {
  const l = relativeLuminance(hex)
  const vsLight = 1.05 / (l + 0.05)
  const vsDark = (l + 0.05) / (relativeLuminance(INK_DARK) + 0.05)
  return vsDark >= vsLight ? INK_DARK : INK_LIGHT
}

/**
 * The accent lifted toward white until it reaches 3:1 against the lightest Pokédex panel, for
 * anything that must be SEEN in the accent: focus rings, selection outlines, divider lines.
 * Dark and Ghost primaries are below 3:1 as-is; the bright types come back unchanged.
 */
const UI_SURFACE = "#121722"
export function accentForUi(hex: string, minRatio = 3): string {
  const raw = hex.replace("#", "")
  const n = Number.parseInt(raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw.slice(0, 6), 16)
  if (Number.isNaN(n)) return hex
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const surface = relativeLuminance(UI_SURFACE)
  for (let w = 0; w <= 1; w += 0.05) {
    const mixed = `#${rgb.map((v) => Math.round(v + (255 - v) * w).toString(16).padStart(2, "0")).join("")}`
    if ((relativeLuminance(mixed) + 0.05) / (surface + 0.05) >= minRatio) return mixed
  }
  return "#ffffff"
}

function contrast(a: string, b: string): number {
  const x = relativeLuminance(a) + 0.05
  const y = relativeLuminance(b) + 0.05
  return Math.max(x, y) / Math.min(x, y)
}

/**
 * The accent as a FILL under a text label (the accent button). If neither ink reaches 4.5:1 on
 * the raw accent, it is deepened toward black until white does. Today only Fire (#e62829, 4.47
 * with white) moves; every other type comes back unchanged.
 */
export function accentFill(hex: string): string {
  const ink = inkOn(hex)
  if (contrast(hex, ink) >= 4.5) return hex
  const raw = hex.replace("#", "")
  const n = Number.parseInt(raw.length === 3 ? raw.split("").map((c) => c + c).join("") : raw.slice(0, 6), 16)
  if (Number.isNaN(n)) return hex
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  for (let k = 0.05; k <= 1; k += 0.05) {
    const mixed = `#${rgb.map((v) => Math.round(v * (1 - k)).toString(16).padStart(2, "0")).join("")}`
    if (contrast(mixed, INK_LIGHT) >= 4.5) return mixed
  }
  return "#000000"
}

export function accentStyle({ primary, secondary }: Accent): CSSProperties {
  const fill = accentFill(primary)
  return {
    "--pk-accent": primary,
    "--pk-accent-fill": fill,
    "--pk-accent-ui": accentForUi(primary),
    // Same lift to 4.5:1, for small TEXT set in the accent (section numbers).
    "--pk-accent-text": accentForUi(primary, 4.5),
    "--pk-accent-2": secondary,
    "--pk-on-accent": inkOn(fill),
  } as CSSProperties
}
