import type { Namespace } from "./manifest.generated"

/**
 * The header carrying the request pathname. Set by `src/proxy.ts`: on Next 16 a
 * `middleware.ts` here does NOT run and 404s every route. The header stays absent
 * on requests the proxy skips (static files, `_next`). Server translations
 * fall back to the full catalog when the path is unavailable.
 */
export const PATHNAME_HEADER = "x-pathname"

/**
 * Namespaces loaded only under a matching URL prefix. Everything not listed here is
 * CORE — loaded on every request. That default is deliberate: a new locale file joins
 * CORE automatically, so forgetting to scope it costs bytes, never missing keys.
 *
 * `pnpm check:i18n` verifies that every namespace a route actually uses is reachable
 * from that route, so a bad entry here fails CI instead of blanking the UI.
 *
 * Route-group segments in parentheses are NOT part of the URL — match real pathnames.
 */
export const SCOPED_NAMESPACES = [
  {
    // 425 KB of Pokémon data — 69% of the payload if every page ships it.
    prefix: "/smartrotom/pokedex",
    namespaces: [
      "smartrotom/pokedex/abilities.json",
      "smartrotom/pokedex/forms.json",
      "smartrotom/pokedex/moves.json",
      "smartrotom/pokedex/spawns.json",
    ],
  },
  {
    // Squirdle guesses species by name — `pixelmon_*`/`form_*` live in forms.json,
    // not in the CORE pokedex/common.json that only carries `type_*`.
    prefix: "/smartrotom/arcade",
    namespaces: ["smartrotom/pokedex/forms.json"],
  },
  { prefix: "/smartrotom/rooker", namespaces: ["smartrotom/rooker.json"] },
  { prefix: "/smartrotom/pullbewear", namespaces: ["smartrotom/pullbewear.json"] },
  { prefix: "/smartrotom/wigglypop", namespaces: ["smartrotom/wigglypop.json"] },
  { prefix: "/smartrotom/starbank", namespaces: ["smartrotom/starbank.json"] },
  { prefix: "/smartrotom/pasaporte", namespaces: ["smartrotom/pasaporte.json"] },
  { prefix: "/smartrotom/trabajos", namespaces: ["smartrotom/movilidad.json"] },
  // No page of their own any more: their panels and hooks are mounted by Movilidad, which loads both.
  { prefix: "/smartrotom/garaje", namespaces: ["smartrotom/garaje.json"] },
  { prefix: "/smartrotom/gps", namespaces: ["smartrotom/gps.json"] },
  {
    // Movilidad is built from the panels of the garage and the map of the GPS.
    prefix: "/smartrotom/movilidad",
    namespaces: ["smartrotom/movil.json", "smartrotom/garaje.json", "smartrotom/gps.json"],
  },
  { prefix: "/smartrotom/gobierno", namespaces: ["smartrotom/boletin.json"] },
  { prefix: "/smartrotom/furrettoday", namespaces: ["smartrotom/furrettoday.json"] },
  // The styles showcase renders the Rooker, Wigglypop, Starbank, Pasaporte and
  // Furret Today kit components, which call useTranslations for these namespaces.
  // Without this entry the showcase shows raw keys. Each namespace stays scoped
  // to its own app prefix too.
  {
    prefix: "/smartrotom/styles",
    namespaces: [
      "smartrotom/rooker.json",
      "smartrotom/wigglypop.json",
      "smartrotom/starbank.json",
      "smartrotom/pasaporte.json",
      "smartrotom/furrettoday.json",
      "smartrotom/garaje.json",
      "smartrotom/gps.json",
      "smartrotom/movil.json",
      // The Gobierno kit (Dialog, Tag, Tabs…) and the road components call useTranslations("boletin.*").
      "smartrotom/boletin.json",
    ],
  },
  // misiones stays CORE: the styles showcase chapters (MsPrimitivasChapter,
  // MsTableroChapter) render its seal and paper copy from /smartrotom/styles,
  // so scoping it to /smartrotom/misiones blanks them. check:i18n catches this.
  // Entirely off /smartrotom, so no other route can reach it.
  { prefix: "/wingull", namespaces: ["wingull.json"] },
  // The download page and public pack views share this catalog.
  { prefix: "/app", namespaces: ["app.json"] },
  // bidkea (7 KB: the whole buy loop's copy, so the one piece of this list that is no longer
  // tiny), liga (0.2 KB) and guias (65 B) stay CORE on purpose: an entry here is only worth
  // its config cost when the file is big enough to matter, and bidkea is one app opened from
  // the SmartRotom shell at a time. Revisit if it passes ~12 KB.
] as const satisfies ReadonlyArray<{ prefix: string; namespaces: readonly Namespace[] }>

export type ScopedPrefix = (typeof SCOPED_NAMESPACES)[number]["prefix"]
const scoped = new Set<Namespace>(SCOPED_NAMESPACES.flatMap((scope) => [...scope.namespaces]))

export function coreNamespaces(all: readonly Namespace[]): Namespace[] {
  return all.filter((namespace) => !scoped.has(namespace))
}

export function scopeForPathname(pathname: string): ScopedPrefix | undefined {
  return SCOPED_NAMESPACES.find(({ prefix }) => pathname === prefix || pathname.startsWith(`${prefix}/`))?.prefix
}

export function segmentNamespaces(prefix: ScopedPrefix): readonly Namespace[] {
  return SCOPED_NAMESPACES.find((scope) => scope.prefix === prefix)?.namespaces ?? []
}
