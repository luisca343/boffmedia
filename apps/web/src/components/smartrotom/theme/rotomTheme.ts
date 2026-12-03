export type RotomThemeId = "dark" | "light" | "tulipan" | "mizu" | "oasis" | "auto"

/** What a themeable app actually renders: there is no third option. */
export type RotomMode = "light" | "dark"

export interface RotomTheme {
  id: RotomThemeId
  label: string
  /**
   * Class applied to the SmartRotom root. `""` is the default palette (no class).
   *
   * NOTE: only `""` is backed by CSS today. `light`/`tulipan`/`mizu`/`oasis` declare their
   * class here but no stylesheet defines it, so they are `ready: false` and hidden from the
   * picker (picking one would repaint nothing). This table is the contract: flip `ready`
   * to true when a palette ships.
   */
  className: string
  /**
   * The light/dark a themeable app adopts under this theme.
   *
   * This is the whole point of the table: most SmartRotom apps ship only a light/dark
   * axis (`.ca-app[data-theme]`, `.nt-app[data-theme]`) and have no Tulipán or Oasis
   * variant. Rather than leaving them unstyled, each theme declares which mode an app
   * should fall back to. `"system"` follows the OS.
   */
  mode: RotomMode | "system"
  /** Has a palette (or, for `auto`, a defined behaviour). Only ready themes are pickable. */
  ready: boolean
  /** Three preview dots for the picker. Literal classes — never composed. */
  swatches: readonly [string, string, string]
}

export const ROTOM_THEMES: readonly RotomTheme[] = [
  { id: "dark", label: "Oscuro", className: "", mode: "dark", ready: true, swatches: ["bg-layer-2", "bg-layer-3", "bg-primary"] },
  { id: "light", label: "Claro", className: "theme-light", mode: "light", ready: false, swatches: ["bg-white", "bg-slate-100", "bg-primary"] },
  { id: "tulipan", label: "Tulipán", className: "theme-tulipan", mode: "light", ready: false, swatches: ["bg-pink-50", "bg-pink-100", "bg-pink-500"] },
  { id: "mizu", label: "Mizu", className: "theme-mizu", mode: "light", ready: false, swatches: ["bg-cyan-50", "bg-cyan-100", "bg-cyan-500"] },
  { id: "oasis", label: "Oasis", className: "theme-oasis", mode: "dark", ready: false, swatches: ["bg-amber-950", "bg-amber-900", "bg-amber-500"] },
  { id: "auto", label: "Auto", className: "", mode: "system", ready: true, swatches: ["bg-white", "bg-layer-3", "bg-primary"] },
] as const

/** The themes the picker offers. */
export const PICKABLE_THEMES: readonly RotomTheme[] = ROTOM_THEMES.filter((t) => t.ready)

export const DEFAULT_THEME: RotomThemeId = "dark"

/** Anything unrecognised (a stale persisted id, a theme an app can't render) → dark. */
export const FALLBACK_MODE: RotomMode = "dark"

export function themeById(id: string | null | undefined): RotomTheme {
  // Resolves EVERY declared theme, ready or not. `ready` only gates the picker: a hidden
  // theme still drives the light/dark of apps that have one — the Notas toggle writes
  // "light" here (useNotesTheme) and must keep working.
  return ROTOM_THEMES.find((t) => t.id === id) ?? ROTOM_THEMES.find((t) => t.id === DEFAULT_THEME)!
}

/** The class the SmartRotom root wears for a theme. */
export function themeClass(id: string | null | undefined): string {
  return themeById(id).className
}

/**
 * Resolve a theme to the light/dark an app should render.
 * `systemDark` is the OS preference, only consulted by `auto`.
 */
export function resolveMode(id: string | null | undefined, systemDark: boolean): RotomMode {
  const t = themeById(id)
  if (t.mode === "system") return systemDark ? "dark" : "light"
  return t.mode ?? FALLBACK_MODE
}
