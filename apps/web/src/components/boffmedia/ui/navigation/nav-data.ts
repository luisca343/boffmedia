import { getGameEntry, getToolHref, toolsVisibleTo, type ToolAccessView } from "@/data/games"
import { hubConfig } from "@/data/hub"
import { HUB_SLUGS } from "@/components/boffmedia/ui/tools/tools-data"
import type { IconName } from "@boffmedia/ui"
import { canViewerAccessTool, type ToolId } from "@boffmedia/tool-access"

export interface NavItem {
  label: string
  href: string
  /** Leaves the site: rendered as a plain anchor in a new tab. */
  external?: boolean
  /** Access-catalog id; the item is dropped from menus when the tool is hidden. */
  toolId?: ToolId
  icon?: IconName
  iconSrc?: string
}

export interface NavGroup {
  name: string
  href?: string
  items: NavItem[]
}

export interface NavSection {
  title: string
  href: string
  hue?: number
  groups?: NavGroup[]
  items: NavItem[]
}

export interface NavEntry {
  labelKey: string
  route: string
  menu?: "tools" | "comunidad"
  /** Only for an entry that is a different kind of thing from its neighbours
   *  (App is a download, not a page of the site). */
  icon?: IconName
  /**
   * First path segments that belong to this section, so the item stays lit on
   * every page under it — not only on its own hub. Without this, "Herramientas"
   * went dark on /pokemon and "Comunidad" on /eventos.
   */
  owns?: readonly string[]
}

type T = (key: string) => string

const DISCORD_URL = "https://discord.gg/TWqjNHQz7d"

export const PRIMARY_NAV: NavEntry[] = [
  { labelKey: "home", route: "/" },
  { labelKey: "tools", route: "/herramientas", menu: "tools", owns: ["herramientas", ...HUB_SLUGS] },
  {
    labelKey: "community",
    route: "/community",
    menu: "comunidad",
    owns: ["community", "eventos", "juegos", "torneos", "clasificacion", "logros", "calendario", "foro", "u"],
  },
  { labelKey: "app", route: "/app", owns: ["app"], icon: "download" },
]

/** Whether `entry` is the section the current page lives in. */
export function isNavEntryActive(entry: NavEntry, pathname: string): boolean {
  if (entry.route === "/") return pathname === "/"
  const seg = pathname.split("/").filter(Boolean)[0] ?? ""
  return (entry.owns ?? [entry.route.slice(1)]).includes(seg)
}

/**
 * Tools menu derived from the games registry (single source of truth for
 * routes and names) — adding a game/tool there updates this menu, the hub,
 * the category landings and the shell sidebar together.
 */
export function buildToolsSections(t: T, view: ToolAccessView = {}): NavSection[] {
  return HUB_SLUGS.flatMap((slug) => {
    const game = getGameEntry(slug)
    const hub = hubConfig[slug]
    if (!game || !hub) return []
    return [
      {
        title: t(game.nameKey),
        href: `/${slug}`,
        hue: hub.hue,
        groups: game.categories
          .map((c) => ({
            name: t(c.nameKey),
            href: c.href,
            items: toolsVisibleTo(c.tools, view)
              .filter((tool) => tool.showInSidebar !== false)
              .map((tool) => ({
                label: t(tool.nameKey),
                href: tool.href,
                icon: tool.sidebarIcon,
                iconSrc: tool.landing?.iconSrc,
              })),
          }))
          .filter((g) => g.items.length > 0),
        items: [],
      },
    ]
  })
}

/**
 * Comunidad is three short groups, not a catalogue: the dropdown shows them as
 * one panel of columns (see `NavDropdown`'s `layout="columns"`), never the
 * two-pane rail the tools menu needs. The desktop app is NOT here — it is a
 * top-level entry in PRIMARY_NAV.
 */
export function buildComunidadSections(t: T, view: ToolAccessView = {}): NavSection[] {
  const sections: NavSection[] = [
    {
      title: t("nav.v3.sections.compete"),
      href: "/torneos",
      items: [
        { label: t("nav.v3.items.tournaments"), href: "/torneos", icon: "trophy" },
        { label: t("nav.v3.items.ranking"), href: "/clasificacion", icon: "chart" },
        { label: t("nav.v3.items.achievements"), href: "/logros", icon: "star" },
      ],
    },
    {
      title: t("nav.v3.sections.participate"),
      href: "/eventos",
      items: [
        { label: t("nav.v3.items.events"), href: "/eventos", icon: "flag" },
        { label: t("nav.v3.items.games"), href: "/juegos", icon: "gamepad" },
        { label: t("nav.v3.items.calendar"), href: "/calendario", icon: "calendar" },
        { label: t("nav.v3.items.raffles"), href: getToolHref("otros", "sorteos"), icon: "gift", toolId: "misc.sorteos" },
      ],
    },
    {
      title: t("nav.v3.sections.talk"),
      href: "/foro",
      items: [
        { label: t("nav.v3.items.forum"), href: "/foro", icon: "message" },
        { label: t("nav.v3.items.discord"), href: DISCORD_URL, icon: "discord", external: true },
      ],
    },
  ]
  return sections.map((section) => ({
    ...section,
    items: section.items.filter((item) => !item.toolId || canViewerAccessTool(item.toolId, view)),
  }))
}

export interface FooterLink {
  route?: string
  href?: string
  labelKey: string
  external?: boolean
  toolId?: ToolId
}

// Footer map: where each part of Boffmedia lives, one column per area. The app
// gets its own block in the brand column, and legal goes to the bottom bar.
export const FOOTER_COLS: { titleKey: string; links: FooterLink[] }[] = [
  {
    titleKey: "tools",
    links: [
      { route: "/pokemon", labelKey: "hubPokemon" },
      { route: "/mhwilds", labelKey: "hubMhwilds" },
      { route: "/otros", labelKey: "hubOther" },
      { route: "/herramientas", labelKey: "allTools" },
    ],
  },
  {
    titleKey: "community",
    links: [
      { route: "/torneos", labelKey: "tournaments" },
      { route: "/clasificacion", labelKey: "ranking" },
      { route: "/eventos", labelKey: "events" },
      { route: "/juegos", labelKey: "games" },
      { route: "/foro", labelKey: "forum" },
      { route: getToolHref("otros", "sorteos"), labelKey: "raffles", toolId: "misc.sorteos" },
      { href: DISCORD_URL, labelKey: "discord", external: true },
    ],
  },
  {
    titleKey: "boffmedia",
    links: [
      // Neither `/admin` nor `/styles/components` belongs here: the footer
      // renders for everyone, and both are internal. Admins reach /admin from
      // the account menu, which gates it on isBoffAdmin() (AccountNav); the
      // component showcase stays reachable by URL for developers.
      { route: "/changelog", labelKey: "changelog" },
      { route: "/contacto", labelKey: "contact" },
      { route: "/perfil", labelKey: "profile" },
    ],
  },
]

export const FOOTER_LEGAL: { route: string; labelKey: string }[] = [
  { route: "/privacidad", labelKey: "privacy" },
  { route: "/cookies", labelKey: "cookies" },
  { route: "/terminos", labelKey: "terms" },
  { route: "/cancelaciones", labelKey: "cancellations" },
  { route: "/devoluciones", labelKey: "returns" },
  { route: "/reembolsos", labelKey: "refunds" },
]

export const FOOTER_SOCIAL: { icon: IconName; labelKey: string; href: string }[] = [
  { icon: "discord", labelKey: "discord", href: DISCORD_URL },
]
