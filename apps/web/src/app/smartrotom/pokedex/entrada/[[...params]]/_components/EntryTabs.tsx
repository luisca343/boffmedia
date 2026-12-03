"use client"

import Link from "next/link"
import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"

// Section ids match the scroll-spy targets rendered by page.tsx.
const TABS = [
  { id: "info", label: "tab_info" },
  { id: "evo", label: "tab_evolution" },
  { id: "stats", label: "tab_stats" },
  { id: "effect", label: "tab_effectiveness" },
  { id: "spawns", label: "tab_spawns" },
  { id: "moves", label: "tab_moves" },
  { id: "variants", label: "tab_variants" },
]

// useLayoutEffect warns during SSR; the indicator only needs measuring in the browser.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect

/** Nearest ancestor that actually scrolls vertically, or null (= viewport). */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
  for (let node = el?.parentElement ?? null; node; node = node.parentElement) {
    const { overflowY } = getComputedStyle(node)
    if ((overflowY === "auto" || overflowY === "scroll")) return node
  }
  return null
}

/**
 * Section links with a sliding, type-coloured indicator. Scroll-spy via
 * IntersectionObserver rooted at the sections' scroll pane (falls back to the viewport).
 */
export function EntryTabs({ resetKey }: { resetKey: string }) {
  const t = useTranslations("pokedex")
  const [activeTab, setActiveTab] = useState<string>("info")
  const navRef = useRef<HTMLElement | null>(null)
  const tabRefs = useRef<Record<string, HTMLAnchorElement | null>>({})
  const [indicator, setIndicator] = useState<{ x: number; w: number } | null>(null)

  useEffect(() => {
    const callback: IntersectionObserverCallback = (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      if (visible.length > 0) setActiveTab(visible[0].target.id)
    }
    // The header sits outside the scroll pane, so observe against the pane itself: the
    // band is then measured from the pane's top edge, not from the viewport's.
    const first = document.getElementById(TABS[0].id)
    const root = scrollParent(first)
    const observer = new IntersectionObserver(callback, { root, rootMargin: "-10% 0px -80% 0px", threshold: 0 })
    TABS.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [resetKey])

  // Measure the active tab; re-measure whenever any tab resizes (compact mode, fonts, locale).
  useIsoLayoutEffect(() => {
    const measure = () => {
      const el = tabRefs.current[activeTab]
      if (!el) return
      setIndicator((prev) =>
        prev && prev.x === el.offsetLeft && prev.w === el.offsetWidth ? prev : { x: el.offsetLeft, w: el.offsetWidth },
      )
    }
    measure()
    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(measure)
    Object.values(tabRefs.current).forEach((el) => el && ro.observe(el))
    return () => ro.disconnect()
  }, [activeTab])

  // Keep the active tab visible when the strip overflows (narrow screens). Horizontal only —
  // scrollIntoView would also scroll the content pane.
  useEffect(() => {
    const nav = navRef.current
    const el = tabRefs.current[activeTab]
    if (!nav || !el || nav.scrollWidth <= nav.clientWidth) return
    const left = el.offsetLeft - nav.clientWidth / 2 + el.offsetWidth / 2
    nav.scrollTo({ left, behavior: "smooth" })
  }, [activeTab])

  return (
    <nav ref={navRef} className="dex-tabs" aria-label={t("hero.sections")}>
      <span
        aria-hidden="true"
        className="dex-tab-indicator"
        data-ready={indicator !== null}
        style={indicator ? { transform: `translateX(${indicator.x}px)`, width: indicator.w } : undefined}
      />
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
            onClick={() => setActiveTab(tab.id)}
            className="dex-tab dex-focus"
          >
            {t(tab.label)}
          </Link>
        )
      })}
    </nav>
  )
}
