"use client"

import { usePathname } from "next/navigation"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { PokeballIcon } from "./ui"
import {
  BookOpenIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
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
    <aside
      data-collapsed={collapsed}
      aria-label={t("sidebar.nav")}
      className="dex-scope dex-sidebar hidden h-full shrink-0 flex-col lg:flex"
    >
      <DexChromeStyles />
      <div className="flex h-full min-h-0 flex-col gap-4 overflow-y-auto overflow-x-hidden px-3.5 py-4 scrollbar-none">
        <div className={`flex items-center gap-3 border-b border-white/[0.05] pb-4 ${collapsed ? "flex-col px-0" : "px-1"}`}>
          <div className="dex-brand-tile" aria-hidden="true">
            <PokeballIcon size={20} color="currentColor" />
          </div>
          {!collapsed && (
            <div className="flex min-w-0 flex-col">
              <b className="font-pk-display text-sm font-bold tracking-tight text-pk-surface-50">Pokédex</b>
              <span className="text-xs text-pk-surface-400">SmartRotom</span>
            </div>
          )}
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
