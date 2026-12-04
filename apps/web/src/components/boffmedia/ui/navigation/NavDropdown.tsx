"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, ToolIcon } from "@boffmedia/ui"
import type { NavSection, NavItem } from "./nav-data"

const ITEM_CLS =
  "group/item flex items-center gap-[0.6875rem] px-4 py-2 font-body text-14 font-medium leading-[1.2] text-txt-muted no-underline transition-colors duration-[140ms] animate-[bm-nd-item_0.16s_both] motion-reduce:animate-none hover:bg-accent-soft hover:text-txt focus-visible:bg-accent-soft focus-visible:text-txt focus-visible:outline-none"

function DropItems({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  return (
    <div className="flex flex-col">
      {items.map((it, i) => {
        const inner = (
          <>
            <ToolIcon
              name={it.icon || "wrench"}
              src={it.iconSrc}
              size={15}
              className="shrink-0 text-txt-dim transition-colors duration-[140ms] group-hover/item:text-accent"
            />
            <span className="flex-1">{it.label}</span>
            <Icon
              name={it.external ? "external" : "chevronRight"}
              size={12}
              className={cn(
                "shrink-0 transition-[opacity,transform,color] duration-[140ms] group-hover/item:text-accent group-hover/item:opacity-100",
                it.external ? "opacity-60" : "opacity-0 group-hover/item:translate-x-0.5",
              )}
            />
          </>
        )
        const style = { animationDelay: `${i * 22}ms` }
        return it.external ? (
          <a key={it.href} href={it.href} target="_blank" rel="noopener noreferrer" role="menuitem" style={style} className={ITEM_CLS} onClick={onNavigate}>
            {inner}
          </a>
        ) : (
          <Link key={it.href} href={it.href} role="menuitem" style={style} className={ITEM_CLS} onClick={onNavigate}>
            {inner}
          </Link>
        )
      })}
    </div>
  )
}

/**
 * Comunidad's shape: a few short groups side by side in one panel. The rail +
 * sheet split exists for the tools menu, where one game can hold a dozen tools;
 * for three groups of two to four links it only added a second hover.
 */
function DropColumns({ sections, href, onNavigate }: { sections: NavSection[]; href: string; onNavigate: () => void }) {
  const tNav = useTranslations("nav.v3")
  return (
    <div className="flex flex-col">
      <div className="flex px-1.5 pb-2 pt-2.5">
        {sections.map((s) => (
          <div key={s.title} className="w-[12.5rem]">
            <Link
              href={s.href}
              onClick={onNavigate}
              className="group/cat flex items-center gap-1.5 px-4 pb-1 pt-2 font-mono text-10 font-semibold uppercase leading-none tracking-caps-wide text-txt-muted no-underline transition-colors duration-[140ms] hover:text-accent"
            >
              <span className="flex-1">{s.title}</span>
            </Link>
            <DropItems items={s.items} onNavigate={onNavigate} />
          </div>
        ))}
      </div>
      <Link
        href={href}
        role="menuitem"
        onClick={onNavigate}
        className="group/all flex items-center gap-2 border-t border-line px-5 py-3 font-display text-13 font-bold uppercase leading-none tracking-caps text-txt-muted no-underline transition-colors duration-[140ms] hover:text-txt focus-visible:text-txt"
      >
        {tNav("allCommunity")}
        <Icon name="arrow" size={13} className="text-accent transition-transform duration-[140ms] group-hover/all:translate-x-0.5" />
      </Link>
    </div>
  )
}

function DropSheet({ sec }: { sec: NavSection }) {
  const style = sec.hue != null ? ({ ["--ghue" as string]: String(sec.hue) } as React.CSSProperties) : undefined
  return (
    <div
      className="max-h-[min(72vh,35rem)] w-[15.75rem] overflow-y-auto px-1.5 pb-3.5 pt-2.5"
      style={style}
    >
      {sec.groups ? (
        <div>
          {sec.groups.map((gr, gi) => (
            <div key={gr.name || gi} className="mt-1 first:mt-0">
              {gr.name &&
                (gr.href ? (
                  <Link
                    href={gr.href}
                    className="group/cat flex items-center gap-1.5 px-4 pb-1 pt-2 font-mono text-10 font-semibold uppercase leading-none tracking-caps-wide text-txt-muted no-underline transition-colors duration-[140ms] hover:text-accent"
                  >
                    <span className="flex-1">{gr.name}</span>
                    <Icon
                      name="chevronRight"
                      size={11}
                      className="opacity-0 transition-[opacity,transform] duration-[140ms] group-hover/cat:translate-x-0.5 group-hover/cat:opacity-100"
                    />
                  </Link>
                ) : (
                  <h5 className="flex items-center gap-1.5 px-4 pb-1 pt-2 font-mono text-10 font-semibold uppercase leading-none tracking-caps-wide text-txt-muted">
                    <span className="flex-1">{gr.name}</span>
                  </h5>
                ))}
              <DropItems items={gr.items} />
            </div>
          ))}
        </div>
      ) : (
        <DropItems items={sec.items} />
      )}
    </div>
  )
}

export interface NavDropdownProps {
  label: string
  href: string
  active?: boolean
  sections: NavSection[]
  /**
   * `rail`: games on the left, the hovered game's tools on the right (tools).
   * `columns`: every section side by side in one panel (Comunidad).
   */
  layout?: "rail" | "columns"
  /** Force the panel open and keep it open — for the design-system showcase. */
  demoOpen?: boolean
}

export function NavDropdown({ label, href, active, sections, layout = "rail", demoOpen }: NavDropdownProps) {
  const tNav = useTranslations("nav.v3")
  const [open, setOpen] = React.useState(!!demoOpen)
  const [hovSec, setHovSec] = React.useState(0)
  const closeTm = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(() => () => { if (closeTm.current) clearTimeout(closeTm.current) }, [])
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !demoOpen) setOpen(false) }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [open, demoOpen])

  const enter = () => { if (closeTm.current) clearTimeout(closeTm.current); setOpen(true) }
  const leave = () => { if (demoOpen) return; closeTm.current = setTimeout(() => setOpen(false), 150) }

  const sec = sections[Math.min(hovSec, sections.length - 1)] || sections[0]

  return (
    <span className={cn("flex items-stretch", demoOpen ? "w-fit" : "relative")} onMouseEnter={enter} onMouseLeave={leave}>
      {!demoOpen && (
        <Link
          href={href}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-current={active ? "true" : undefined}
          onClick={() => setOpen(false)}
          onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true) } }}
          className={cn(
            "flex items-center gap-[0.4375rem] border-y-[3px] border-transparent font-display text-16 font-bold uppercase leading-none tracking-caps no-underline transition-colors duration-[140ms]",
            active || open ? "text-txt" : "text-txt-muted hover:text-txt",
            active && "border-b-accent",
          )}
        >
          {label}
          <Icon
            name="chevronDown"
            size={13}
            className={cn("transition-[opacity,transform,color] duration-[140ms]", open ? "rotate-180 text-accent opacity-100" : "opacity-50")}
          />
        </Link>
      )}

      {open && (
        <div
          role="menu"
          aria-label={tNav("menuOf", { label })}
          className={cn(
            "cut-tag cut-tag-edge [--cut-line:var(--line-2)] [--cut-tag:10px] z-dropdown flex w-fit border border-solid border-line-2 border-t-accent bg-panel shadow-raise animate-[bm-nd-pop_0.14s_ease-out] motion-reduce:animate-none",
            demoOpen ? "relative" : "absolute left-[-1.125rem] top-full",
          )}
        >
          {layout === "columns" ? (
            <DropColumns sections={sections} href={href} onNavigate={() => { if (!demoOpen) setOpen(false) }} />
          ) : (
          <>
          <div className="flex w-[14.5rem] flex-col gap-0.5 border-r border-line bg-panel-2 py-2.5 px-2" role="none">
            {sections.map((s, i) => {
              const hueStyle = s.hue != null ? ({ ["--ghue" as string]: String(s.hue) } as React.CSSProperties) : undefined
              return (
                <Link
                  key={s.title || i}
                  href={s.href}
                  role="menuitem"
                  style={hueStyle}
                  onMouseEnter={() => setHovSec(i)}
                  onFocus={() => setHovSec(i)}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "group/game flex items-center gap-[0.5625rem] px-2.5 py-[0.5625rem] font-display text-13 font-bold uppercase leading-none tracking-caps no-underline transition-colors duration-[140ms]",
                    i === hovSec ? "bg-panel text-txt" : "text-txt-muted",
                  )}
                >
                  <i aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rotate-45 bg-[hsl(var(--ghue,22)_72%_56%)]" />
                  <span className="flex-1">{s.title}</span>
                  <Icon
                    name="chevronRight"
                    size={13}
                    className={cn("transition-opacity duration-[140ms]", i === hovSec ? "text-accent opacity-100" : "opacity-0")}
                  />
                </Link>
              )
            })}
          </div>
          <DropSheet sec={sec} />
          </>
          )}
        </div>
      )}
    </span>
  )
}
