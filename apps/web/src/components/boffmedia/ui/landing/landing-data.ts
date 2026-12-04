import { findToolEntryById, getLandingItems, getToolHref, isToolEntryVisible, type ToolAccessView } from "@/data/games"
import type { ToolId } from "@boffmedia/tool-access"
import { HUB_SLUGS } from "@/components/boffmedia/ui/tools/tools-data"
import type { IconName } from "@boffmedia/ui"
import { ASSET, staticAsset } from "@/lib/assets"

/* Journey palette — each stop tints the sky; color interpolates continuously
   between stops so there are no hard edges between sections. */
export const TV3_ZONES: [number, number, number][] = [
  [255, 92, 10], // 0 · Hero — brand orange
  [255, 138, 34], // 1 · Herramientas — amber
  [77, 163, 255], // 2 · SmartRotom — blue
  [255, 84, 52], // 3 · Torneos — red-orange
  [52, 211, 119], // 4 · Juegos — green
  [255, 178, 36], // 5 · Comunidad — gold
  [255, 92, 10], // 6 · Meta — orange
]

export const TV3_STOPS = [
  { id: "tv-hero", n: "00", t: "Inicio", tk: "hero" },
  { id: "tv-cp1", n: "01", t: "Herramientas", tk: "tools" },
  { id: "tv-cp2", n: "02", t: "SmartRotom", tk: "smartrotom" },
  { id: "tv-cp3", n: "03", t: "Torneos", tk: "torneos" },
  { id: "tv-cp4", n: "04", t: "Juegos", tk: "juegos" },
  { id: "tv-cp5", n: "05", t: "Comunidad", tk: "comunidad" },
  { id: "tv-meta", n: "06", t: "Meta", tk: "meta" },
]

/** Real tool count across every hub game for this viewer (drives the landing "utilidades" stat). */
export function tv3ToolCount(view: ToolAccessView = {}): number {
  return HUB_SLUGS.reduce((n, slug) => n + getLandingItems(slug, view).length, 0)
}

interface Tv3Tool {
  ix: string
  n: string
  d: string
  ic: IconName
  href: string
  tk?: string
  /** Access-catalog id; the card is hidden from viewers who cannot see that tool. */
  toolId: ToolId
}

// Curated landing feature list — display copy (name/description/icon) is
// landing-specific, but hrefs derive from the `@/data/games` registry so a
// route change follows automatically instead of drifting here.
export const TV3_TOOLS: Tv3Tool[] = [
  { ix: "01", n: "BattleSim", d: "Simulador de combates dobles VGC con daño previsto.", ic: "sword", href: getToolHref("pokemon", "battlesim"), tk: "battlesim", toolId: "pokemon.battlesim" },
  { ix: "02", n: "Calculadora de daño", d: "Rangos VGC y singles al instante, con enlaces.", ic: "calc", href: getToolHref("pokemon", "damageCalc"), tk: "damageCalc", toolId: "pokemon.vgc-calc" },
  { ix: "03", n: "VGC Tracker", d: "Registra partidas y analiza tu rendimiento.", ic: "chart", href: getToolHref("pokemon", "tracker"), tk: "tracker", toolId: "pokemon.vgc-tracker" },
  { ix: "04", n: "Análisis de Meta", d: "Uso, tendencias y detalle por especie del meta VGC.", ic: "trending", href: getToolHref("pokemon", "meta"), tk: "metaAnalysis", toolId: "pokemon.vgc-meta" },
  { ix: "05", n: "Claves de Steam", d: "Catálogo de claves para sorteos y entregas.", ic: "key", href: getToolHref("otros", "keys"), tk: "steamKeys", toolId: "misc.keys" },
  { ix: "06", n: "TCG Pocket", d: "Colección, sobres y combates del TCG Pocket.", ic: "cards", href: getToolHref("pokemon", "tcgPanel"), tk: "tcgPocket", toolId: "pokemon.tcgpocket" },
]

/** The curated tools this viewer may see: role gate and tool access, same predicate as every listing. */
export function tv3ToolsFor(view: ToolAccessView = {}): Tv3Tool[] {
  return TV3_TOOLS.filter((tool) => {
    const entry = findToolEntryById(tool.toolId)
    return entry ? isToolEntryVisible(entry, view) : false
  })
}

export const TV3_FEATS = ["Multiplataforma", "Pokédex viva", "Economía en vivo", "Mensajería"]

// TV3_GAMES stays editorial: there is no games-showcase API, and these three
// servers are real. Unlike the stats and the activity ticker, nothing here is a
// stand-in for data we could have fetched.
export const TV3_GAMES: { n: string; d: string; tag: string; img: string; fit: "cover" | "logo"; tk: string }[] = [
  { n: "Pixelmon Wingull 2", d: "La aventura Pokémon definitiva dentro de Minecraft.", tag: "Insignia — Temporada 04", img: staticAsset(ASSET.boffmedia.img, 'personajes.webp'), fit: "cover", tk: "wingull" },
  { n: "Minecraft Bingo", d: "Carreras de objetivos por equipos, ediciones rápidas.", tag: "Competitivo — Semanal", img: staticAsset(ASSET.boffmedia.img, 'bingo.png'), fit: "logo", tk: "bingo" },
  { n: "Project ZomBOFF", d: "Supervivencia cooperativa en un mundo infectado.", tag: "Survival — Noches especiales", img: staticAsset(ASSET.boffmedia.img, 'events/zomboff.png'), fit: "logo", tk: "zomboff" },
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
