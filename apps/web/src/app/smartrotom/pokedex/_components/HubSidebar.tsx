"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { DexBrand } from "./DexBrand"
import {
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  User,
  HomeIcon,
  MapIcon,
  Palette,
  SparklesIcon,
  Swords,
  Target,
  type IconGlyph,
} from "@boffmedia/ui"
import { ALL_TYPES } from "../_utils/typeColors"
import { useDexCounts } from "../_hooks/useDexCounts"
import { useSidebarCollapsed } from "../_hooks/useSidebarCollapsed"
import { DexChromeStyles } from "./DexChromeStyles"
import { DexProgress } from "./DexProgress"
import { RecentlyViewed } from "./RecentlyViewed"

type NavItem = { href: string; label: string; icon: IconGlyph; count?: number }

/**
 * Pokédex navigation. Reads the type accent (`--pk-accent`) from whatever wraps it —
 * the entry page sets it from the current Pokémon; everywhere else it is the
 * Pokédex orange. Collapses to an icon rail, persisted per browser.
 */
export function HubSidebar() {
  const t = useTranslations("pokedex")
  const pathname = usePathname() ?? ""
  const counts = useDexCounts()
  const [collapsed, toggleCollapsed] = useSidebarCollapsed()

  const NAV_DATA: NavItem[] = [
    { href: "/smartrotom/pokedex", label: t("sidebar_home"), icon: HomeIcon },
    { href: "/smartrotom/pokedex/entrada", label: t("sidebar_pokemon"), icon: BookOpenIcon, count: counts.pokemon },
    { href: "/smartrotom/pokedex/mi-pokedex", label: t("sidebar_mine"), icon: User },
    { href: "/smartrotom/pokedex/spawns", label: t("sidebar_appearances"), icon: Target },
    { href: "/smartrotom/pokedex/localizacion", label: t("sidebar_biomes"), icon: MapIcon, count: counts.biomes },
  ]

  const NAV_REF: NavItem[] = [
    { href: "/smartrotom/pokedex/movimientos", label: t("sidebar_moves"), icon: Swords, count: counts.moves },
    { href: "/smartrotom/pokedex/habilidades", label: t("sidebar_abilities"), icon: SparklesIcon, count: counts.abilities },
    { href: "/smartrotom/pokedex/tipos", label: t("sidebar_types"), icon: Palette, count: ALL_TYPES.length },
  ]

  const toggleLabel = collapsed ? t("sidebar.expand") : t("sidebar.collapse")
  const ToggleIcon = collapsed ? ChevronRightIcon : ChevronLeftIcon

  return (
    <>
    <aside
      data-collapsed={collapsed}
      aria-label={t("sidebar.nav")}
      className="dex-scope dex-sidebar hidden h-full shrink-0 flex-col lg:flex"
    >
      <DexChromeStyles />
      <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto overflow-x-hidden px-3.5 py-4 scrollbar-none">
        <div className={`flex items-center gap-3 border-b border-white/[0.05] pb-4 ${collapsed ? "flex-col px-0" : "px-1"}`}>
          <DexBrand compact={collapsed} />
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-label={toggleLabel}
            aria-expanded={!collapsed}
            title={toggleLabel}
            className={`dex-focus grid h-7 w-7 place-items-center rounded-lg text-pk-surface-400 transition-colors hover:bg-white/[0.05] hover:text-pk-surface-100 ${collapsed ? "" : "ml-auto"}`}
          >
            <ToggleIcon className="h-4 w-4" />
          </button>
        </div>

        <DexProgress collapsed={collapsed} />

        {/* Two groups, no visible headings: the larger gap between them is the split. The
            names stay as each nav landmark's accessible name. */}
        <div className="flex flex-col gap-6">
          <NavSection items={NAV_DATA} label={t("sidebar_data")} pathname={pathname} collapsed={collapsed} />
          <NavSection items={NAV_REF} label={t("sidebar_reference")} pathname={pathname} collapsed={collapsed} />
        </div>

        <RecentlyViewed collapsed={collapsed} />
      </div>
    </aside>
    <DexMobileNav items={[...NAV_DATA, ...NAV_REF]} pathname={pathname} label={t("sidebar.nav")} />
    </>
  )
}

/**
 * Below `lg` the sidebar is hidden, so every Pokédex section stays one tap away from this bar.
 * Fixed to the bottom (thumb reach), scrolls sideways if the labels do not fit; the active
 * section is marked with the type accent and `aria-current`. Scroll containers reserve its
 * height with `max-lg:pb-*`.
 */
function DexMobileNav({ items, pathname, label }: { items: NavItem[]; pathname: string; label: string }) {
  return (
    <nav
      aria-label={label}
      className="dex-scope fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.08] bg-[#070a10]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="m-0 flex list-none overflow-x-auto p-0 scrollbar-none">
        {items.map((item) => {
          const isActive =
            item.href === "/smartrotom/pokedex" ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/")
          const Icon = item.icon
          return (
            <li key={item.href} className="min-w-[5.5rem] flex-1">
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`relative flex h-14 flex-col items-center justify-center gap-1 px-1 text-[0.6875rem] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--pk-accent-ui,#fb923c)] ${
                  isActive ? "text-pk-surface-50" : "text-pk-surface-400 hover:text-pk-surface-100"
                }`}
              >
                {isActive && <span aria-hidden="true" className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[var(--pk-accent-ui,#fb923c)]" />}
                <Icon className={`h-[1.125rem] w-[1.125rem] ${isActive ? "text-[var(--pk-accent-ui,#fb923c)]" : ""}`} />
                <span className="max-w-full truncate">{item.label}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function NavSection({
  items,
  label,
  pathname,
  collapsed,
}: {
  items: NavItem[]
  label: string
  pathname: string
  collapsed: boolean
}) {
  const t = useTranslations("pokedex")
  return (
    <nav className="flex flex-col gap-1" aria-label={label}>
      {items.map((item) => {
        const isActive =
          item.href === "/smartrotom/pokedex"
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(item.href + "/")
        const Icon = item.icon
        const fullLabel = item.count !== undefined ? t("sidebar.countAria", { label: item.label, count: item.count }) : item.label
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            aria-label={collapsed ? fullLabel : undefined}
            title={collapsed ? fullLabel : undefined}
            className="dex-nav-link dex-focus"
          >
            <span className="dex-nav-icon">
              <Icon className="h-4 w-4" />
            </span>
            {!collapsed && (
              <>
                <span className="truncate">{item.label}</span>
                {item.count !== undefined && <span className="dex-count font-pk-mono">{item.count}</span>}
              </>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
