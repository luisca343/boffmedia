"use client"

import Link from "next/link"
import { useEffect, useRef, useState, type MouseEvent } from "react"
import { useTranslations } from "next-intl"
import { ScrollStrip } from "../../../_components/ScrollStrip"

// Section ids match the scroll-spy targets rendered by page.tsx, in the order of the pane.
const TABS = [
  { id: "info", label: "tab_info" },
  { id: "spawns", label: "tab_spawns" },
  { id: "evo", label: "tab_evolution" },
  { id: "breeding", label: "tab_breeding" },
  { id: "stats", label: "tab_stats" },
  { id: "effect", label: "tab_effectiveness" },
  { id: "moves", label: "tab_moves" },
  { id: "variants", label: "tab_variants" },
]

/** Nearest ancestor that actually scrolls vertically, or null (= viewport). */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if (overflowY === "auto" || overflowY === "scroll") return node
  }
  return null
}

/**
 * Quick access to the pane's sections. Scroll-spy via IntersectionObserver rooted at the pane's
 * own scroller (falls back to the viewport); the current section is `aria-current="location"`.
 */
export function EntryTabs({ resetKey }: { resetKey: string }) {
  const t = useTranslations("pokedex")
  const [activeTab, setActiveTab] = useState<string>("info")
  const navRef = useRef<HTMLElement | null>(null)
  const tabRefs = useRef<Record<string, HTMLAnchorElement | null>>({})

  useEffect(() => {
    const callback: IntersectionObserverCallback = (entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visible.length > 0) setActiveTab(visible[0].target.id)
    }
    // The tabs sit outside the scroll pane, so observe against the pane itself: the band is
    // then measured from the pane's top edge, not from the viewport's.
    const first = document.getElementById(TABS[0].id)
    const root = scrollParent(first)
    const observer = new IntersectionObserver(callback, { root, rootMargin: "-10% 0px -80% 0px", threshold: 0 })
    TABS.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [resetKey])

  // Keep the active tab fully visible when the strip overflows (compact), clear of the 32 px arrows that
  // overlay the strip's ends. Strip-only scroll: scrollIntoView would also scroll the pane and the shell.
  const mounted = useRef(false)
  useEffect(() => {
    const nav = navRef.current
    const el = tabRefs.current[activeTab]
    const first = !mounted.current
    mounted.current = true
    if (!nav || !el || nav.scrollWidth <= nav.clientWidth) return
    const ARROW = 32
    const left = el.offsetLeft - ARROW
    const right = el.offsetLeft + el.offsetWidth + ARROW
    let to = nav.scrollLeft
    if (left < nav.scrollLeft) to = Math.max(0, left)
    else if (right > nav.scrollLeft + nav.clientWidth) to = Math.min(nav.scrollWidth - nav.clientWidth, right - nav.clientWidth)
    if (to === nav.scrollLeft) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    nav.scrollTo({ left: to, behavior: first || reduce ? "auto" : "smooth" })
  }, [activeTab])

  // A hash jump would also scroll every overflow-hidden ancestor (the screen shell), shifting the
  // whole entry up and leaving a black band under it. Scroll the pane alone instead.
  const jump = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    const target = document.getElementById(id)
    const pane = scrollParent(target)
    setActiveTab(id)
    if (!target || !pane) return
    event.preventDefault()
    const offset = target.getBoundingClientRect().top - pane.getBoundingClientRect().top
    pane.scrollTo({ top: pane.scrollTop + offset - 16, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })
    history.replaceState(null, "", `#${id}`)
  }

  return (
    <ScrollStrip
      as="nav"
      scrollerRef={(el) => {
        navRef.current = el
      }}
      aria-label={t("hero.sections")}
      wrapClassName="flex-none"
      className="relative flex h-10 flex-none gap-0.5 overflow-x-auto border-b border-pk-ln-1 bg-pk-gr-0 px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.id
        return (
          <Link
            key={tab.id}
            ref={(el) => {
              tabRefs.current[tab.id] = el
            }}
            href={`#${tab.id}`}
            aria-current={isActive ? "location" : undefined}
            onClick={(event) => jump(event, tab.id)}
            className={`relative inline-flex h-10 flex-none items-center whitespace-nowrap px-3 text-[13px] font-semibold hover:underline hover:underline-offset-4 ${
              isActive ? "text-pk-tx-1" : "text-pk-tx-2"
            }`}
          >
            {t(tab.label)}
            {isActive && <span aria-hidden="true" className="absolute inset-x-2 bottom-0 h-[3px] rounded-t bg-pk-primary-400" />}
          </Link>
        )
      })}
    </ScrollStrip>
  )
}
