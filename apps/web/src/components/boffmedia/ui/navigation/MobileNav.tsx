"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, IconButton, ToolIcon, CAPTION } from "@boffmedia/ui"
import { LangSwitcher } from "./LangSwitcher"
import { MobileAccount } from "./AccountNav"
import { PRIMARY_NAV, buildToolsSections, buildComunidadSections, isNavEntryActive, type NavItem, type NavSection } from "./nav-data"
import { useToolAccessView } from "@/components/boffmedia/ui/tools/ToolAccessProvider"
import { ChangelogLink } from "./ChangelogLink"

function MobileItem({ it, onNavigate }: { it: NavItem; onNavigate: () => void }) {
  const cls =
    "flex items-center gap-2.5 px-1 py-2.5 font-body text-15 font-medium leading-none text-txt-muted no-underline transition-colors duration-fast hover:text-txt focus-inset"
  const inner = (
    <>
      <ToolIcon name={it.icon || "wrench"} src={it.iconSrc} size={15} className="shrink-0 text-txt-dim" />
      <span className="flex-1">{it.label}</span>
      {it.external && <Icon name="external" size={12} className="shrink-0 text-txt-dim" />}
    </>
  )
  return it.external ? (
    <a href={it.href} target="_blank" rel="noopener noreferrer" onClick={onNavigate} className={cls}>
      {inner}
    </a>
  ) : (
    <Link href={it.href} onClick={onNavigate} className={cls}>
      {inner}
    </Link>
  )
}

const SUBHEAD = cn(CAPTION, "flex items-center gap-2 px-1 pb-1 pt-3 no-underline focus-inset")

/**
 * Groups keep their labels here too. Flattening them left "Panel", "Cartas",
 * "Combates" and "Tracker" under "Pokémon" with nothing saying which belong to
 * TCG Pocket and which to the competitive tools.
 */
function NavAccordion({ label, active, hub, sections, onNavigate }: { label: string; active: boolean; hub: { href: string; label: string }; sections: NavSection[]; onNavigate: () => void }) {
  const [open, setOpen] = React.useState(false)

  return (
    <div className="border-b border-line">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          "flex w-full items-center justify-between py-3.5 font-display text-18 font-bold uppercase leading-none tracking-display focus-inset",
          active ? "text-accent" : "text-txt",
        )}
      >
        {label}
        <Icon
          name="chevronDown"
          size={16}
          className={cn("shrink-0 text-txt-dim transition-transform duration-fast", open && "rotate-180 text-accent")}
        />
      </button>
      {open && (
        <div className="pb-3">
          <Link
            href={hub.href}
            onClick={onNavigate}
            className="mb-1 flex items-center gap-2 px-1 py-2 font-display text-14 font-bold uppercase leading-none tracking-caps text-txt no-underline focus-inset"
          >
            {hub.label}
            <Icon name="arrow" size={13} className="text-accent" />
          </Link>
          {sections.map((s) => (
            <div key={s.title} className="mb-2">
              <Link
                href={s.href}
                onClick={onNavigate}
                className={cn(SUBHEAD, "text-txt")}
              >
                {s.hue != null && (
                  <i aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[hsl(var(--ghue,22)_72%_56%)]" style={{ ["--ghue"]: s.hue } as React.CSSProperties} />
                )}
                {s.title}
              </Link>
              {s.groups ? (
                s.groups.map((g, _i, all) => (
                  <div key={g.name} className="pl-3">
                    {/* A lone group groups nothing: its label either repeats the
                        game (MH Wilds) or says "Herramientas" under a tools menu. */}
                    {all.length === 1 ? null : g.href ? (
                      <Link href={g.href} onClick={onNavigate} className={cn(SUBHEAD, "pt-2 text-txt-dim")}>{g.name}</Link>
                    ) : (
                      <span className={cn(SUBHEAD, "pt-2 text-txt-dim")}>{g.name}</span>
                    )}
                    {g.items.map((it) => <MobileItem key={it.href} it={it} onNavigate={onNavigate} />)}
                  </div>
                ))
              ) : (
                s.items.map((it) => <MobileItem key={it.href} it={it} onNavigate={onNavigate} />)
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function MobileNav({ pathname }: { pathname: string }) {
  const t = useTranslations()
  const tNav = useTranslations("nav.v3")
  const view = useToolAccessView()
  const toolsSections = React.useMemo(() => buildToolsSections(t, view), [t, view])
  const comunidadSections = React.useMemo(() => buildComunidadSections(t, view), [t, view])
  const [open, setOpen] = React.useState(false)
  const menuBtnId = React.useId()

  React.useEffect(() => {
    setOpen(false)
  }, [pathname])

  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setOpen(false); document.getElementById(menuBtnId)?.focus() }
    }
    document.addEventListener("keydown", onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  const close = React.useCallback(() => setOpen(false), [])

  return (
    <>
      <IconButton
        id={menuBtnId}
        name={open ? "x" : "menu"}
        aria-label={open ? tNav("closeMenu") : tNav("openMenu")}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="min-[1120px]:hidden"
      />

      {open && (
        <div className="fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-drawer min-[1120px]:hidden">
          <button type="button" aria-label={tNav("closeMenu")} tabIndex={-1} onClick={close} className="absolute inset-0 bg-black/60" />
          <nav
            aria-label={tNav("mobileNavAria")}
            className="absolute inset-x-0 top-0 max-h-full overflow-y-auto border-b-2 border-accent bg-base px-5 pb-6 pt-1 shadow-raise"
          >
            {/* From 900px the bar shows these itself; the drawer then only holds
                account, language and Novedades. */}
            <div className="flex flex-col min-[900px]:hidden">
              {PRIMARY_NAV.map((n) =>
                n.menu ? (
                  <NavAccordion
                    key={n.route}
                    label={tNav(n.labelKey)}
                    active={isNavEntryActive(n, pathname)}
                    hub={{ href: n.route, label: tNav(n.menu === "tools" ? "allTools" : "allCommunity") }}
                    sections={n.menu === "tools" ? toolsSections : comunidadSections}
                    onNavigate={close}
                  />
                ) : (
                  <Link
                    key={n.route}
                    href={n.route}
                    onClick={close}
                    aria-current={isNavEntryActive(n, pathname) ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2 border-b border-line py-3.5 font-display text-18 font-bold uppercase leading-none tracking-display no-underline focus-inset",
                      isNavEntryActive(n, pathname) ? "text-accent" : "text-txt",
                    )}
                  >
                    {n.icon && <Icon name={n.icon} size={17} className="text-accent" />}
                    {tNav(n.labelKey)}
                  </Link>
                ),
              )}
            </div>

            <div className="mt-5 flex items-center gap-2.5">
              <LangSwitcher />
            </div>

            <ChangelogLink mobile />

            <MobileAccount onNavigate={close} />
          </nav>
        </div>
      )}
    </>
  )
}
