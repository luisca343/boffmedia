"use client"

import { getWebManifest } from "@/data/tool-catalog"
import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { CAPTION, CAPTION_11, Icon, ToolIcon, cn, type IconName } from "@boffmedia/ui"
import { useDismiss } from "@boffmedia/ui/hooks/use-dismiss"
import { isToolNew, useToolChromeLocked } from "@boffmedia/tool-kit"
import { getGameEntry, toolsVisibleTo, type GameEntry } from "@/data/games"
import { useToolAccessView } from "./ToolAccessProvider"
import { hubConfig } from "@/data/hub"
import { HUB_SLUGS, hueColorOf, hueStyle } from "./tools-data"
import { activeToolBase, useToolLinkGuard } from "./useToolLinkGuard"
import { GameLogo } from "./GameLogo"
import { ArtImage } from "./ArtImage"

interface SideItem {
  href: string
  label: string
  icon: IconName
  iconSrc?: string
  isNew?: boolean
}
interface SideGroup {
  name: string
  items: SideItem[]
}

// ── game switcher (rail header) ──────────────────────────────────────────────
function GameSwitch({ slug, compact, hoverOpen }: { slug: string; compact: boolean; hoverOpen: boolean }) {
  const t = useTranslations()
  const tShell = useTranslations("toolsUi.shell")
  const [open, setOpen] = React.useState(false)
  const ref = React.useRef<HTMLDivElement>(null)
  const hub = hubConfig[slug]
  const game = getGameEntry(slug)
  const view = useToolAccessView()

  useDismiss(ref, () => setOpen(false), open)

  if (!hub || !game) return null

  return (
    // The rail header is the same rung as a tool's `ToolStrip`: they sit side by
    // side, both under the Navbar, and their bottom hairlines are read as ONE
    // line across the shell. So its height is `--tool-bar-h`, not whatever the
    // switcher button plus a `p-3` gutter happened to add up to (74px against
    // the bar's 58 — the step was visible on every tool page).
    <div ref={ref} className={cn("relative flex h-[var(--tool-bar-h,3.25rem)] items-center", compact ? "px-1" : "px-3")}>
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        title={tShell("switchGame", { game: t(game.nameKey) })}
        onClick={() => setOpen((v) => !v)}
        // `py-[0.3125rem]` (not the old 7) is what lets the 34px seal live inside a
        // 58px row with air left over on both sides.
        className={cn(
          "group/sw cut-tag cut-tag-edge hover:[--cut-line:var(--accent-line)] flex w-full items-center whitespace-nowrap border border-solid border-line bg-panel py-[0.3125rem] transition-[border-color,background] duration-fast ease-std hover:border-accent-line hover:bg-panel-2 focus-edge",
          compact
            ? cn(
                "justify-center gap-0 px-[0.375rem]",
                "group-focus-within/rail:justify-start group-focus-within/rail:gap-3 group-focus-within/rail:pl-[0.375rem] group-focus-within/rail:pr-[0.625rem]",
                hoverOpen && "group-hover/rail:justify-start group-hover/rail:gap-3 group-hover/rail:pl-[0.375rem] group-hover/rail:pr-[0.625rem]",
              )
            : "gap-3 pl-[0.375rem] pr-[0.625rem]",
        )}
      >
        <GameLogo label={hub.logoLabel} hueColor={hueColorOf(hub.hue)} size="sm" imageSrc={game.icon} bare />
        <span
          className={cn(
            "min-w-0 flex-1 text-left font-display text-15 font-bold uppercase leading-none tracking-text",
            compact && "hidden group-focus-within/rail:!block",
            compact && hoverOpen && "group-hover/rail:!block",
          )}
        >
          {t(game.nameKey)}
        </span>
        <Icon
          name="chevronDown"
          size={16}
          className={cn(
            "flex-none text-txt-muted transition-transform duration-fast ease-std",
            open && "rotate-180",
            compact && "hidden group-focus-within/rail:!block",
            compact && hoverOpen && "group-hover/rail:!block",
          )}
        />
      </button>
      {open && (
        // `top-full` keeps the old 6px gap under the button: the row is now 58px
        // tall around a 46px button, so its bottom edge is 6px above the row's.
        <div className="absolute left-3 top-full z-local-3 min-w-[14.25rem] border border-solid border-line-2 bg-panel shadow-pop animate-[bm-menu-in_0.16s_ease-out] motion-reduce:animate-none">
          {HUB_SLUGS.map((s) => {
            const g = getGameEntry(s)
            if (!g) return null
            // A hub whose every tool is hidden is not offered (the current one stays).
            if (s !== slug && !g.categories.some((c) => toolsVisibleTo(c.tools, view).length > 0)) return null
            return (
              <Link
                key={s}
                href={`/${s}`}
                onClick={() => setOpen(false)}
                className={cn(
                  "focus-inset flex w-full items-center gap-[0.625rem] whitespace-nowrap border-b border-solid border-line px-3 py-[0.625rem] font-mono text-12 font-semibold uppercase leading-none tracking-display no-underline transition-[background,color] duration-fast ease-std last:border-b-0 hover:bg-panel-2 hover:text-txt",
                  s === slug ? "text-accent" : "text-txt-muted",
                )}
              >
                <span className="relative grid h-5 w-5 flex-none place-items-center overflow-hidden">
                  <ArtImage src={g.icon} alt="" sizes="20px" fit="contain" fallback={<Icon name="gamepad" size={14} />} />
                </span>
                {t(g.nameKey)}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ── the collapsible rail ─────────────────────────────────────────────────────
function SideRail({
  slug,
  groups,
  activeHref,
  onNavigate,
  pinned,
  onTogglePin,
  hoverOpen,
}: {
  slug: string
  groups: SideGroup[]
  activeHref: string
  onNavigate?: () => void
  pinned: boolean
  onTogglePin: () => void
  /** False while an immersive tool holds the chrome — see `ToolShell` below. */
  hoverOpen: boolean
}) {
  const tShell = useTranslations("toolsUi.shell")
  const hub = hubConfig[slug]
  const hue = hub ? hueColorOf(hub.hue) : "var(--accent)"
  const min = !pinned
  const showGroupHeaders = groups.length > 1

  const labelFade = min
    ? cn(
        "opacity-0 transition-opacity duration-200 group-focus-within/rail:opacity-100",
        hoverOpen && "group-hover/rail:opacity-100",
      )
    : "opacity-100"

  return (
    <nav
      aria-label={tShell("railAria")}
      style={hueStyle(hue)}
      className={cn(
        // Open / minimised rail widths. Tokens rather than literals because the
// rail is the one piece of chrome that should get MORE room on a large
// display, not just taller type — 264px of nav beside 2000px of content
// is what made the tools read as a 1080p layout stretched sideways.
        "group/rail relative h-full [--ro:var(--rail-open,16.5rem)] [--rw:var(--rail-min,4.5rem)]",
        "transition-[width] duration-med ease-emph",
        min ? "w-[var(--rw)] focus-within:w-[var(--ro)] max-lg:w-full" : "w-[var(--ro)]",
        min && hoverOpen && "hover:w-[var(--ro)]",
      )}
    >
      <div
        className={cn(
          "absolute inset-y-0 left-0 z-local-1 flex flex-col overflow-hidden border-r border-solid border-line bg-[color-mix(in_srgb,var(--panel)_55%,var(--bg))]",
          "transition-[width,box-shadow] duration-med ease-emph max-lg:!w-full",
          min
            ? "w-[var(--rw)] group-focus-within/rail:z-local-2 group-focus-within/rail:w-[var(--ro)]"
            : "w-[var(--ro)]",
          min &&
            hoverOpen &&
            "group-hover/rail:z-local-2 group-hover/rail:w-[var(--ro)] group-hover/rail:shadow-[28px_0_80px_-34px_rgba(0,0,0,0.8)]",
        )}
      >
        <div className="flex-none border-b border-solid border-line">
          <GameSwitch slug={slug} compact={min} hoverOpen={hoverOpen} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-[0.625rem] pb-4">
          {groups.map((g) => (
            <div key={g.name} className="mt-1.5 first:mt-0">
              {showGroupHeaders && (
                <div className={cn(CAPTION, "whitespace-nowrap px-[1.625rem] pb-[0.4375rem] pt-3.5 text-txt-dim", labelFade)}>
                  {g.name}
                </div>
              )}
              {g.items.map((it) => {
                const on = it.href === activeHref
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    onClick={onNavigate}
                    title={it.label}
                    // The rail is the ONLY thing naming an App surface, now that
                    // those views carry no title of their own. Colour and the 3px
                    // bar say "you are here" to sighted users; without this the
                    // rail is N identical links to a screen reader.
                    aria-current={on ? "page" : undefined}
                    className={cn(
                      "group/link focus-inset relative flex min-h-control-md w-full items-center gap-3 overflow-hidden py-2 pl-6 pr-3 no-underline transition-[color,background] duration-fast ease-std",
                      min
                        ? cn(
                            "whitespace-nowrap group-focus-within/rail:whitespace-normal",
                            hoverOpen && "group-hover/rail:whitespace-normal",
                          )
                        : "whitespace-normal",
                      "before:absolute before:left-0 before:top-1/2 before:w-[3px] before:-translate-y-1/2 before:bg-[var(--ghue)] before:transition-[height] before:duration-med before:ease-std before:content-['']",
                      on
                        ? "text-txt before:h-[62%] [background:linear-gradient(90deg,color-mix(in_srgb,var(--ghue)_14%,transparent),color-mix(in_srgb,var(--ghue)_3%,transparent)_62%,transparent)]"
                        : "text-txt-muted before:h-0 hover:bg-[color-mix(in_srgb,var(--panel-2)_75%,transparent)] hover:text-txt hover:before:h-[34%]",
                    )}
                  >
                    <span className={cn("relative grid w-6 flex-none place-items-center transition-colors duration-fast ease-std", on ? "text-[var(--ghue)]" : "text-txt-dim group-hover/link:text-txt-muted")}>
                      <ToolIcon name={it.icon} src={it.iconSrc} size={24} />
                    </span>
                    <span
                      className={cn(
                        "min-w-0 flex-1 font-body text-14 leading-[1.1]",
                        min
                          ? cn(
                              "overflow-hidden whitespace-nowrap text-ellipsis group-focus-within/rail:overflow-visible group-focus-within/rail:break-words group-focus-within/rail:text-clip",
                              hoverOpen && "group-hover/rail:overflow-visible group-hover/rail:break-words group-hover/rail:text-clip",
                            )
                          : "break-words",
                        labelFade,
                      )}
                    >
                      {it.label}
                    </span>
                    {it.isNew && (
                      <span className={cn(CAPTION, "flex-none text-accent", labelFade)}>{tShell("new")}</span>
                    )}
                  </Link>
                )
              })}
            </div>
          ))}
        </div>

        <div className="flex-none border-t border-solid border-line max-lg:hidden">
          <button
            type="button"
            onClick={onTogglePin}
            aria-pressed={pinned}
            title={pinned ? tShell("collapseTitle") : tShell("pin")}
            className="group/pin focus-inset flex h-control-md w-full items-center gap-3 overflow-hidden whitespace-nowrap pl-6 pr-3 text-txt-dim transition-colors duration-fast ease-std hover:text-txt"
          >
            <span className="grid w-6 flex-none place-items-center">
              <Icon name={pinned ? "collapse" : "chevronRight"} size={18} />
            </span>
            <span className={cn(CAPTION_11, "min-w-0 flex-1 text-left", labelFade)}>
              {pinned ? tShell("collapse") : tShell("pin")}
            </span>
          </button>
        </div>
      </div>
    </nav>
  )
}

/**
 * Escape the shell's content padding (full-bleed sections such as banners).
 * The padding tokens (`--pad-x`/`--pad-y`) are owned by ToolShell below;
 * outside the shell the fallbacks make this a no-op.
 */
/** "New" is derived from the manifest's `addedAt`, so the sidebar badge expires with the hub's. */
const toolEntryIsNew = (toolId: string | undefined) => {
  const manifest = getWebManifest(toolId)
  return manifest ? isToolNew(manifest) : false
}

export function Bleed({ top = false, className, children }: { top?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("mx-[calc(-1*var(--pad-x,0px))]", top && "mt-[calc(-1*var(--pad-y,0px))]", className)}>
      {children}
    </div>
  )
}

/** True when `pathname` matches a tool marked `bleed` in the game data. */
function isBleedRoute(game: GameEntry | undefined, pathname: string): boolean {
  if (!game) return false
  for (const category of game.categories) {
    for (const tool of category.tools) {
      if (!tool.bleed) continue
      if (pathname !== tool.href && !pathname.startsWith(`${tool.href}/`)) continue
      if (tool.bleed === true) return true
      const extraDepth = pathname.slice(tool.href.length).split("/").filter(Boolean).length
      if (extraDepth >= tool.bleed) return true
    }
  }
  return false
}

// ── the shell: sticky rail + main; off-canvas on mobile ──────────────────────
export interface ToolShellProps {
  slug: string
  children: React.ReactNode
}

const RAIL_STORE = "bm-rail-herramientas"

export function ToolShell({ slug, children }: ToolShellProps) {
  const t = useTranslations()
  const tShell = useTranslations("toolsUi.shell")
  const pathname = usePathname() || ""
  const game = getGameEntry(slug)
  const hub = hubConfig[slug]
  // Listing only — the route gate and the API refuse an unauthorised call regardless.
  const view = useToolAccessView()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [pinned, setPinned] = React.useState(false)
  const menuTriggerRef = React.useRef<HTMLButtonElement>(null)
  /**
   * A tool is asking for the chrome to stay still (battlesim, while a battle or
   * a replay is on screen). The minimised rail then stops opening on HOVER
   * only: reaching for a move button at the window's left edge is not a request
   * for the navigation, and having 264px of it slide over the board mid-turn is
   * the kind of interruption you cannot aim your way out of. Everything
   * deliberate still works — the pin, the phone's menu button, and tabbing into
   * the rail, which is a keyboard user actually asking for it.
   */
  const chromeLocked = useToolChromeLocked()

  React.useEffect(() => {
    try {
      setPinned(localStorage.getItem(RAIL_STORE) === "1")
    } catch {
      /* noop */
    }
  }, [])

  React.useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false)
        // The drawer is `invisible` once closed, so focus has to leave it first.
        menuTriggerRef.current?.focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [mobileOpen])

  const togglePin = () =>
    setPinned((v) => {
      const n = !v
      try {
        localStorage.setItem(RAIL_STORE, n ? "1" : "0")
      } catch {
        /* noop */
      }
      return n
    })

  const groups: SideGroup[] = React.useMemo(() => {
    if (!game) return []
    return game.categories
      .map((c) => ({
        name: t(c.nameKey),
        items: toolsVisibleTo(c.tools, view)
          .filter((tool) => tool.showInSidebar !== false)
          .map((tool) => ({
            href: tool.href,
            label: t(tool.nameKey),
            icon: tool.sidebarIcon,
            iconSrc: tool.landing?.iconSrc,
            isNew: toolEntryIsNew(tool.toolId),
          })),
      }))
      .filter((g) => g.items.length > 0)
  }, [game, t, view])

  const bleed = React.useMemo(() => isBleedRoute(game, pathname), [game, pathname])

  /**
   * Let the mounted tool be asked before a link out of it throws away what the
   * user is in the middle of — a battle in progress, today. Inert unless the
   * tool registered a guard, and scoped to ITS routes: everything under the
   * tool's own href keeps the tool mounted, so only a link past that boundary
   * is a departure worth a dialog.
   */
  useToolLinkGuard(React.useMemo(() => activeToolBase(game, pathname), [game, pathname]))

  /** Group + tool for the current route, for the mobile breadcrumb. Derived from
   *  the same `groups` the rail renders, so the two can never disagree. */
  const activeCrumb = React.useMemo(() => {
    for (const g of groups) {
      const item = g.items.find((i) => i.href === pathname)
      if (item) return { group: g.name, label: item.label }
    }
    return null
  }, [groups, pathname])

  if (!game || !hub) return <>{children}</>

  return (
    <div data-footer-flush="" className="flex min-h-[calc(100dvh_-_var(--nav-h))] items-stretch">
      <aside
        className={cn(
          "z-sticky flex-none self-start max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-drawer max-lg:h-screen max-lg:w-[18rem] max-lg:shadow-raise",
          "max-lg:transition-[transform,visibility] max-lg:duration-300",
          "lg:sticky lg:top-[var(--nav-h)] lg:h-[calc(100dvh_-_var(--nav-h))]",
          mobileOpen ? "max-lg:translate-x-0 max-lg:visible" : "max-lg:-translate-x-full max-lg:invisible",
        )}
      >
        <SideRail
          slug={slug}
          groups={groups}
          activeHref={pathname}
          pinned={pinned}
          onTogglePin={togglePin}
          hoverOpen={!chromeLocked}
          onNavigate={() => setMobileOpen(false)}
        />
      </aside>

      {mobileOpen && <div className="fixed inset-0 z-dropdown bg-[var(--scrim)] lg:hidden" aria-hidden="true" onClick={() => setMobileOpen(false)} />}

      {/* Below lg the phone bar right under this line sits INSIDE the box the
          page gives a tool, so the tool's viewport and its sticky offset both
          have to shrink by that bar — or a viewport tool (battlesim) overflows
          the window by exactly one bar and the page scrolls. */}
      <div className="min-w-0 flex-1 max-lg:[--tool-sticky-top:calc(var(--nav-h)_+_var(--tool-bar-h,3.25rem))] max-lg:[--tool-vh:calc(100dvh_-_var(--nav-h)_-_var(--tool-bar-h,3.25rem))]">
        {/* Same rung as the rail header above and as a tool's own bar: one height
            token, so the phone bar does not read as a third, taller band. `min-h`
            rather than `h` because a long breadcrumb is allowed to grow it. */}
        <div className="sticky top-[var(--nav-h)] z-nav flex min-h-[var(--tool-bar-h,3.25rem)] items-center gap-3 border-b border-solid border-line bg-base-2 px-[1.375rem] py-[0.375rem] lg:hidden">
          <button
            ref={menuTriggerRef}
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label={tShell("openToolsMenu")}
            className="cut-tag cut-tag-edge flex flex-none items-center gap-3 border border-solid border-line bg-panel py-[0.3125rem] pl-[0.375rem] pr-[0.625rem] focus-edge"
          >
            <GameLogo label={hub.logoLabel} hueColor={hueColorOf(hub.hue)} size="sm" imageSrc={game.icon} bare />
            <span className="font-display text-15 font-bold uppercase leading-none tracking-text">{t(game.nameKey)}</span>
            <Icon name="list" size={18} className="text-txt-muted" />
          </button>

          {/* On a phone the rail collapses to the button above, which says only
              the game. That left nothing naming the tool — fine while every view
              carried its own title, wrong now that App surfaces do not. */}
          {activeCrumb && (
            <nav aria-label={tShell("breadcrumb")} className="flex min-w-0 items-center gap-2 overflow-hidden">
              {/* The group shrinks before the tool name does, and is dropped when it
                  only repeats the game already named on the button (MH Wilds). */}
              {activeCrumb.group.toLowerCase() !== t(game.nameKey).toLowerCase() && (
                <>
                  <span className={cn(CAPTION_11, "min-w-0 max-w-[45%] shrink truncate text-txt-dim")}>
                    {activeCrumb.group}
                  </span>
                  <span aria-hidden="true" className="flex-none text-11 leading-none text-line-2">/</span>
                </>
              )}
              <span className="truncate font-display text-14 font-bold uppercase leading-none tracking-display text-accent">
                {activeCrumb.label}
              </span>
            </nav>
          )}
        </div>
        <div className={cn("min-w-0", !bleed && "[--pad-x:clamp(22px,3.2vw,60px)] [--pad-y:30px] px-[var(--pad-x)] pb-[5.625rem] pt-[var(--pad-y)]")}>
          {children}
        </div>
      </div>
    </div>
  )
}
