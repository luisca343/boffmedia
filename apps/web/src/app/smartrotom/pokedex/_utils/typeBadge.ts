import { TYPE_COLORS } from "./typeColors"
import { relativeLuminance } from "./typeAccent"

/**
 * Colour tokens for the split type badge: a solid type-colour block that carries the
 * glyph, joined to a deep type-tinted body that carries the label.
 *
 * Everything here is DERIVED from `TYPE_COLORS` (plus the three move-damage
 * categories), so a type colour still changes in exactly one place. Contrast is
 * computed, not hand-picked: the label is a near-white tint of the type on a dark
 * tint of the type, and the rim is lightened until the badge separates from the
 * lightest Pokédex panel — which is what makes Dark and Ghost visible.
 */

/** Move-damage categories reuse the badge so tables keep one grammar per column. */
export const CATEGORY_COLORS: Record<string, string> = {
  physical: "#ff5a1f",
  special: "#3b7bea",
  status: "#9ca3af",
}

/** Lightest surface a badge sits on (Pokédex panels); the worst case for separation. */
export const BADGE_SURFACE = "#121722"
const BODY_BASE = "#0c1018"
const INK_DARK = "#0b111c"
const INK_LIGHT = "#ffffff"

export type TypeBadgeTokens = {
  /** Solid type colour — the glyph block. */
  solid: string
  /** Glyph colour on the solid block (dark or white, whichever contrasts more). */
  glyph: string
  /** Deep type-tinted label body. */
  body: string
  /** Label text on the body. */
  label: string
  /** 1px rim around the whole badge; ≥3:1 against BADGE_SURFACE. */
  rim: string
}

function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.replace("#", "").slice(0, 6), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function mix(a: string, b: string, weightA: number): string {
  const ca = hexToRgb(a)
  const cb = hexToRgb(b)
  const out = ca.map((v, i) => Math.round(v * weightA + cb[i] * (1 - weightA)))
  return `#${out.map((v) => v.toString(16).padStart(2, "0")).join("")}`
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a)
  const lb = relativeLuminance(b)
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
}

function deriveTokens(solid: string): TypeBadgeTokens {
  const glyph = contrastRatio(solid, INK_DARK) >= contrastRatio(solid, INK_LIGHT) ? INK_DARK : INK_LIGHT
  const body = mix(solid, BODY_BASE, 0.2)
  const label = mix(solid, INK_LIGHT, 0.16)
  // Start from a slightly lifted type colour; keep lifting until it separates.
  let rim = mix(solid, INK_LIGHT, 0.85)
  for (let w = 0.85; contrastRatio(rim, BADGE_SURFACE) < 3 && w > 0.2; w -= 0.05) rim = mix(solid, INK_LIGHT, w)
  return { solid, glyph, body, label, rim }
}

export const TYPE_BADGE_TOKENS: Record<string, TypeBadgeTokens> = Object.fromEntries(
  Object.entries({ ...TYPE_COLORS, ...CATEGORY_COLORS }).map(([type, hex]) => [type, deriveTokens(hex)]),
)

/** Contrast report for the showcase: label/body, glyph/block, rim/surface. */
export function badgeContrast(type: string) {
  const t = TYPE_BADGE_TOKENS[type]
  if (!t) return null
  return {
    label: contrastRatio(t.label, t.body),
    glyph: contrastRatio(t.glyph, t.solid),
    rim: contrastRatio(t.rim, BADGE_SURFACE),
  }
}
