import { isToolNew } from "@boffmedia/tool-kit"
import { getGameEntry, getLandingItems, toolsVisibleTo, type ToolAccessView } from "@/data/games"
import { getWebManifest } from "@/data/tool-catalog"
import { buildSearchText } from "./tool-search"
import { hubConfig } from "@/data/hub"
import { hueColorOf, hueStyle, type ToolCardData as UiToolCardData } from "@boffmedia/ui"

// The card, the grid, the seal and the hue formula now live in `@boffmedia/ui`
// so the launcher renders the same hub. Re-exported so the site's existing
// imports keep working.
export { hueColorOf, hueStyle }

/** Games shown in the v3 tools hub, in order. */
export const HUB_SLUGS = ["pokemon", "mhwilds", "minecraft", "hytale", "otros"] as const

export type HubSlug = (typeof HUB_SLUGS)[number]

/** The shared card data plus the fields only the site's landings use — the
 *  featured hero and its feature chips have no counterpart in the launcher. */
export interface ToolCardData extends UiToolCardData {
  href: string
  features: string[]
  featured?: boolean
  heroImage?: string
  /** Landing artwork stays available to the featured panel without becoming a card icon. */
  landingArtSrc?: string
  iconSrc?: string
  /** Normalised search haystack — see `tool-search.ts`. Matching goes through `matchTool`. */
  search?: string
}

export interface HubGame {
  slug: string
  name: string
  short: string
  tagline: string
  hue: number
  hueColor: string
  logoLabel: string
  iconImg?: string
  href: string
  tools: ToolCardData[]
}

const normHref = (href: string) => (href.startsWith("/") ? href : `/${href}`)

type T = (key: string, values?: Record<string, string | number | Date>) => string

/** Build one hub game (metadata + landing tools), translated via a root `t`.
 *  `view` is the viewer's roles + tool access, and drops the tools they are not
 *  meant to see — omitting it hides every role-gated tool. */
export function buildHubGame(slug: string, t: T, view: ToolAccessView = {}): HubGame | null {
  const game = getGameEntry(slug)
  const hub = hubConfig[slug]
  if (!game || !hub) return null

  const hueColor = hueColorOf(hub.hue)
  const tools: ToolCardData[] = getLandingItems(slug, view).map((item) => {
    const base = `${hub.toolNs}.${item.key}`
    // Identity comes from the kit manifest — the same one the desktop lists
    // from. Only an entry without one (the Pokédex link) is worded here.
    const manifest = getWebManifest(item.toolId)
    const title = manifest ? t(manifest.titleKey) : t(`${base}.title`)
    const desc = manifest ? t(manifest.descriptionKey) : t(`${base}.description`)
    const href = normHref(item.href)
    return {
      key: item.key,
      title,
      desc,
      cat: manifest?.categoryKey ? t(manifest.categoryKey) : undefined,
      features: (item.features ?? []).map((f) => t(`${base}.features.${f}`)),
      icon: item.fallbackIcon,
      href,
      isNew: manifest ? isToolNew(manifest) : false,
      search: buildSearchText({
        title,
        desc,
        gameName: t(game.nameKey),
        gameShort: hub.short,
        gameSlug: slug,
        href,
        keywords: manifest?.keywords,
      }),
      hueColor,
      featured: item.featured ?? false,
      heroImage: item.heroImage,
      landingArtSrc: item.icon,
      iconSrc: item.iconSrc,
    }
  })

  return {
    slug,
    name: t(game.nameKey),
    short: hub.short,
    tagline: t(hub.taglineKey),
    hue: hub.hue,
    hueColor,
    logoLabel: hub.logoLabel,
    iconImg: game.icon || game.logo,
    href: `/${slug}`,
    tools,
  }
}

export function buildHubGames(t: T, view: ToolAccessView = {}): HubGame[] {
  return HUB_SLUGS.map((s) => buildHubGame(s, t, view)).filter((g): g is HubGame => g !== null)
}

export interface ExtLinkData {
  title: string
  desc?: string
  href: string
}

export interface CategoryData extends HubGame {
  banner: { prefix: string; highlight: string; subtitle: string; image?: string }
  featuredTool: ToolCardData | null
  otherTools: ToolCardData[]
  toolSections: ToolSectionData[]
  ext: ExtLinkData[]
  bannerImage?: string
}

export interface ToolSectionData {
  key: string
  title: string
  tools: ToolCardData[]
}

/** Build a game/category landing page's data (banner · featured · tools · external links). */
export function buildCategory(slug: string, t: T, view: ToolAccessView = {}): CategoryData | null {
  const g = buildHubGame(slug, t, view)
  const game = getGameEntry(slug)
  const hub = hubConfig[slug]
  if (!g || !game || !hub) return null

  const banner = hub.headerNs
    ? {
        prefix: t(`${hub.headerNs}.title.prefix`),
        highlight: t(`${hub.headerNs}.title.highlight`),
        subtitle: t(`${hub.headerNs}.subtitle`),
        image: game.bannerImage,
      }
    : { prefix: t("toolsUi.category.bannerPrefix"), highlight: g.name, subtitle: g.tagline, image: game.bannerImage }

  const ext: ExtLinkData[] = game.externalLinks.map((l) => ({
    title: t(`${hub.extNs}.${l.key}`),
    desc: l.desc,
    href: l.href,
  }))

  // Show the first featured tool as the hero. Keep every other tool in its
  // registry category so the landing page can make those boundaries visible
  // instead of flattening the whole catalogue into one grid.
  const featuredTool = g.tools.find((x) => x.featured) ?? null
  const cardsByKey = new Map(g.tools.map((tool) => [tool.key, tool]))
  const toolSections = game.categories
    .map((category) => {
      const keys = [
        ...(category.landing ? [category.key] : []),
        ...toolsVisibleTo(category.tools, view).map((tool) => tool.key),
      ]
      const tools = keys.reduce<ToolCardData[]>((sectionTools, key) => {
        const tool = cardsByKey.get(key)
        if (tool && tool !== featuredTool) sectionTools.push(tool)
        return sectionTools
      }, [])

      return { key: category.key, title: t(category.nameKey), tools }
    })
    .filter((section) => section.tools.length > 0)

  return {
    ...g,
    banner,
    bannerImage: game.bannerImage,
    featuredTool,
    otherTools: toolSections.flatMap((section) => section.tools),
    toolSections,
    ext,
  }
}
