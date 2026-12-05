import { getLandingItems, type LandingItem, type ToolAccessView } from "@/data/games"
import { HUB_SLUGS } from "@/components/boffmedia/ui/tools/tools-data"
import { ASSET, staticAsset } from "@/lib/assets"

/* Journey palette — each stop tints the sky; color interpolates continuously
   between stops so there are no hard edges between sections. */
export const TV3_ZONES: [number, number, number][] = [
  [255, 92, 10], // 0 · Hero — brand orange
  [52, 211, 119], // 1 · Servidores — green
  [77, 163, 255], // 2 · SmartRotom — blue
  [255, 138, 34], // 3 · Herramientas — amber
  [255, 84, 52], // 4 · Torneos — red-orange
  [255, 178, 36], // 5 · Comunidad — gold
  [255, 92, 10], // 6 · Meta — orange
]

/* Labels live in the locale (`landing.stops`, keyed by `tk`); the ids are the anchors. */
export const TV3_STOPS = [
  { id: "tv-hero", n: "00", tk: "hero" },
  { id: "tv-cp1", n: "01", tk: "servidores" },
  { id: "tv-cp2", n: "02", tk: "smartrotom" },
  { id: "tv-cp3", n: "03", tk: "tools" },
  { id: "tv-cp4", n: "04", tk: "torneos" },
  { id: "tv-cp5", n: "05", tk: "comunidad" },
  { id: "tv-meta", n: "06", tk: "meta" },
]

/** Real tool count across every hub game for this viewer (drives the landing "utilidades" stat). */
export function tv3ToolCount(view: ToolAccessView = {}): number {
  return HUB_SLUGS.reduce((n, slug) => n + getLandingItems(slug, view).length, 0)
}

/** The landing's visible tools, straight from the hub's landing selection (access-filtered). */
export function tv3ToolsFor(view: ToolAccessView = {}): LandingItem[] {
  return HUB_SLUGS.flatMap((slug) => getLandingItems(slug, view))
}

/**
 * The Herramientas stop groups the hub's games into three catalogue panels.
 * `slugs` are hub game slugs; a group with no visible tool is not rendered.
 * `lead` picks the headline tool when it is visible.
 */
export const TV3_CATALOG_GROUPS: { id: "pokemon" | "mhwilds" | "otras"; slugs: string[]; lead?: string }[] = [
  { id: "pokemon", slugs: ["pokemon"], lead: "battlesim" },
  { id: "mhwilds", slugs: ["mhwilds"] },
  { id: "otras", slugs: ["minecraft", "hytale", "otros"] },
]

// TV3_GAMES stays editorial: there is no games-showcase API, and these three
// servers are real. Copy lives in the locale files (`landing.juegos`). `href` is
// a real route where one exists; the other games have no page of their own yet,
// so they link to /juegos.
export const TV3_GAMES: { img: string; fit: "cover" | "logo"; tk: string; href: string }[] = [
  { img: staticAsset(ASSET.boffmedia.img, 'personajes.webp'), fit: "cover", tk: "wingull", href: "/wingull" },
  { img: staticAsset(ASSET.boffmedia.img, 'bingo.png'), fit: "logo", tk: "bingo", href: "/juegos" },
  { img: staticAsset(ASSET.boffmedia.img, 'events/zomboff.png'), fit: "logo", tk: "zomboff", href: "/juegos" },
]

/**
 * Floors the landing's community numbers have to clear before they are shown.
 *
 * The stats themselves are real (see the comments in `TvHero` / `TvComunidad`
 * about the editorial fallbacks that used to sit there) — the problem is that a
 * true "1+ usuarios registrados" undersells the site harder than saying nothing
 * does. Below the floor the surface renders its count-free variant; above it the
 * number appears on its own, with nothing to remember to switch back on.
 *
 * `events` is only consulted for the TOTAL: a live event is a signal rather than
 * a size claim, so one running event still shows.
 */
export const TV3_STATS_FLOOR = { users: 25, events: 3, participants: 10 }

export const DISCORD = "https://discord.gg/TWqjNHQz7d"
