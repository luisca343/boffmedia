"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, type IconName, Spinner } from "@boffmedia/ui"
import { AvEnvIcon } from "./av-env"

export interface AvNavItem {
  id: string
  label: string
  icon: IconName
  badge?: React.ReactNode
}

export interface AvNavGroup {
  label: string
  items: AvNavItem[]
}

interface AvShellProps {
  nav: AvNavGroup[]
  section: string
  onNavigate: (id: string) => void
  children: React.ReactNode
  loading?: boolean
}

/** The grouped section list, shared by the desktop rail and the mobile menu. */
function NavGroups({
  nav,
  section,
  onNavigate,
  touch,
}: Pick<AvShellProps, "nav" | "section" | "onNavigate"> & {
  /** 44px rows for fingers. */
  touch?: boolean
}) {
  return (
    <>
      {nav.map((group) => (
        <div key={group.label} className="px-2.5 pt-3.5">
          <span className="block px-2.5 pb-1.5 font-body text-13 font-medium text-txt-dim">{group.label}</span>
          {group.items.map(({ id, label, icon, badge }) => {
            const on = id === section
            return (
              <button
                key={id}
                type="button"
                aria-current={on ? "page" : undefined}
                onClick={() => onNavigate(id)}
                className={cn(
                  "focus-inset flex w-full items-center gap-[0.6875rem] px-2.5 text-left font-body text-14 font-medium leading-none",
                  touch ? "min-h-11" : "min-h-[2.0625rem]",
                  "border-l-[3px] border-solid transition-[color,background,border-color] duration-fast",
                  on
                    ? "text-txt bg-panel-2 border-l-accent"
                    : "text-txt-muted border-l-transparent hover:text-txt hover:bg-panel",
                )}
              >
                <Icon name={icon} size={17} className={cn("shrink-0", on ? "text-accent" : "text-txt-dim")} />
                <span className="flex-1 min-w-0 truncate">{label}</span>
                {badge && <span className="text-13 font-semibold text-accent-bright">{badge}</span>}
              </button>
            )
          })}
        </div>
      ))}
    </>
  )
}

export function AvShell({ nav, section, onNavigate, children, loading }: AvShellProps) {
  const t = useTranslations("admin.shell")
  const [menuOpen, setMenuOpen] = React.useState(false)
  const menuId = React.useId()
  const menuButton = React.useRef<HTMLButtonElement>(null)
  const current = nav.flatMap((group) => group.items).find((item) => item.id === section)

  // A focused number field takes the wheel and changes its value, so scrolling
  // past a score you have just typed would edit it.
  const releaseNumberField = (e: React.WheelEvent) => {
    const field = e.target
    if (field instanceof HTMLInputElement && field.type === "number" && field === document.activeElement) field.blur()
  }

  return (
    // --av-top is where a section starts: under the Navbar and, on a phone, under
    // the bar that opens the menu. Everything pinned in a section measures from it.
    <div
      data-av-shell
      onWheel={releaseNumberField}
      className="grid h-full bg-base [--av-top:calc(var(--nav-h)_+_3.25rem)] [grid-template-columns:minmax(0,1fr)] md:[--av-top:var(--nav-h)] md:[grid-template-columns:15.25rem_minmax(0,1fr)]"
    >
      {/* Desktop rail */}
      {/* The site Navbar is sticky at top 0, so all shell chrome pins below it
          (var(--nav-h)); the rail gets a viewport-bounded height and scrolls
          internally instead of scrolling away with the document. */}
      <aside className="hidden md:flex sticky top-[var(--nav-h)] self-start h-[calc(100dvh_-_var(--nav-h))] overflow-y-auto flex-col border-r border-solid border-line bg-base-2 pb-6 bm-scroll">
        {/* Wordmark only. The site Navbar right above already carries the brand
            lockup, and accent is reserved for the active item — a filled accent
            mark here would out-shout the one thing in the rail that means
            something. The border-b is load-bearing: it is the scroll edge for
            the internally-scrolling rail. */}
        <div className="sticky top-0 z-section flex items-center justify-between gap-3 h-16 shrink-0 px-5 border-b border-solid border-line bg-base-2">
          <span className="font-display text-22 font-extrabold leading-none uppercase text-txt">
            {t("brand")}
          </span>
          <AvEnvIcon />
        </div>

        <nav aria-label={t("brand")}>
          <NavGroups nav={nav} section={section} onNavigate={onNavigate} />
        </nav>
      </aside>

      {/* A section is at least the viewport minus the Navbar and grows with its
          content, so the page is what scrolls: the wheel works wherever the
          pointer is, and so do the space bar, Page Down and End. A section made
          of panes bounds its own height (AvFrame's `flush`). */}
      <div className="flex min-h-[calc(100dvh_-_var(--nav-h))] min-w-0 flex-col">
        {/* Mobile: one 52px bar naming where you are, which opens the whole menu.
            It floats over the content instead of pushing it, so opening it never
            loses the scroll position. */}
        <div
          className="sticky top-[var(--nav-h)] z-sticky shrink-0 bg-base-2 md:hidden"
          onKeyDown={(e) => {
            if (e.key !== "Escape" || !menuOpen) return
            setMenuOpen(false)
            menuButton.current?.focus()
          }}
        >
          <button
            ref={menuButton}
            type="button"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen((open) => !open)}
            className="focus-inset flex h-[3.25rem] w-full items-center gap-3 border-b border-solid border-line px-4 text-left font-body text-15 font-semibold text-txt"
          >
            {current && <Icon name={current.icon} size={17} className="shrink-0" />}
            <span className="min-w-0 flex-1 truncate">{current?.label ?? t("brand")}</span>
            <AvEnvIcon />
            <Icon
              name="chevronDown"
              size={16}
              className={cn("shrink-0 transition-transform duration-fast", menuOpen && "rotate-180")}
            />
          </button>
          <nav
            id={menuId}
            aria-label={t("brand")}
            hidden={!menuOpen}
            className="bm-scroll absolute inset-x-0 top-full max-h-[calc(100dvh_-_var(--nav-h)_-_3.25rem)] overflow-y-auto overscroll-contain border-b border-solid border-line bg-base-2 pb-3.5 shadow-raise"
          >
            <NavGroups
              nav={nav}
              section={section}
              touch
              onNavigate={(id) => {
                setMenuOpen(false)
                onNavigate(id)
              }}
            />
          </nav>
        </div>

        <div className="flex flex-1 flex-col">
          {loading ? (
            <div className="flex items-center justify-center min-h-[60vh]">
              <Spinner size={30} className="text-accent" />
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  )
}
