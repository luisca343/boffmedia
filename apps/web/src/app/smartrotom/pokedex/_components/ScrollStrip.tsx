"use client"

import { useCallback, useEffect, useRef, useState, type ComponentType, type ElementType, type HTMLAttributes, type ReactNode } from "react"
import { useTranslations } from "next-intl"

type Edges = { left: boolean; right: boolean }

/**
 * A horizontally scrolling strip (tabs) that says so: a 32 px arrow button sits over each edge that
 * has more behind it, and only that edge. An arrow scrolls by most of the strip's width. Nothing is
 * reserved for the arrows (they overlay the strip's ends), so a strip that fits shows none and does
 * not move. The arrows are siblings of the scroller, outside any tablist, and are ordinary buttons,
 * so they take Tab focus.
 */
export function ScrollStrip({
  as,
  className = "",
  wrapClassName = "",
  bgClassName = "bg-pk-gr-0",
  arrowClassName = "inset-y-0",
  scrollerRef,
  children,
  ...rest
}: {
  as?: ElementType
  /** Classes of the scrolling element itself. */
  className?: string
  wrapClassName?: string
  /** The surface the strip sits on, so an arrow covers the clipped tab behind it. */
  bgClassName?: string
  /** Vertical placement of the arrows: the whole strip's height by default; a tall scroller (a table) pins them to its top row. */
  arrowClassName?: string
  scrollerRef?: (el: HTMLElement | null) => void
  children: ReactNode
} & Omit<HTMLAttributes<HTMLElement>, "className" | "children">) {
  const t = useTranslations("pokedex")
  const Scroller = (as ?? "div") as ComponentType<any>
  const el = useRef<HTMLElement | null>(null)
  const prev = useRef<HTMLButtonElement | null>(null)
  const next = useRef<HTMLButtonElement | null>(null)
  const [edges, setEdges] = useState<Edges>({ left: false, right: false })

  const setEl = useCallback(
    (node: HTMLElement | null) => {
      el.current = node
      scrollerRef?.(node)
    },
    [scrollerRef],
  )

  useEffect(() => {
    const node = el.current
    if (!node) return
    const measure = () => {
      const left = node.scrollLeft > 1
      const right = node.scrollLeft + node.clientWidth < node.scrollWidth - 1
      setEdges((old) => (old.left === left && old.right === right ? old : { left, right }))
    }
    measure()
    node.addEventListener("scroll", measure, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    Array.from(node.children).forEach((child) => observer.observe(child))
    return () => {
      node.removeEventListener("scroll", measure)
      observer.disconnect()
    }
  }, [children])

  // An arrow that disappears under the keyboard (the strip reached that end) hands focus on, so it is not lost.
  const focused = useRef<"left" | "right" | null>(null)
  useEffect(() => {
    const side = focused.current
    if (!side || (side === "left" ? edges.left : edges.right)) return
    const other = side === "left" ? next.current : prev.current
    const target = other ?? el.current?.querySelector<HTMLElement>("a[href], button, [tabindex='0']")
    focused.current = null
    target?.focus()
  }, [edges])

  const by = (dir: 1 | -1) => {
    const node = el.current
    if (!node) return
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    node.scrollBy({ left: dir * Math.max(64, node.clientWidth * 0.8), behavior: reduce ? "auto" : "smooth" })
  }

  const arrow = `absolute ${arrowClassName} z-40 grid w-8 place-items-center text-pk-tx-1 hover:text-pk-surface-50 dex-focus`
  return (
    <div className={`relative min-w-0 ${wrapClassName}`}>
      <Scroller ref={setEl} className={className} {...rest}>
        {children}
      </Scroller>
      {edges.left && (
        <button ref={prev} onFocus={() => (focused.current = "left")} onBlur={(e) => { if (e.currentTarget.isConnected) focused.current = null }} type="button" onClick={() => by(-1)} aria-label={t("scrollStrip.prev")} className={`${arrow} left-0 ${bgClassName} shadow-[8px_0_8px_-4px_rgba(0,0,0,.35)]`}>
          <Chevron dir="left" />
        </button>
      )}
      {edges.right && (
        <button ref={next} onFocus={() => (focused.current = "right")} onBlur={(e) => { if (e.currentTarget.isConnected) focused.current = null }} type="button" onClick={() => by(1)} aria-label={t("scrollStrip.next")} className={`${arrow} right-0 ${bgClassName} shadow-[-8px_0_8px_-4px_rgba(0,0,0,.35)]`}>
          <Chevron dir="right" />
        </button>
      )}
    </div>
  )
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d={dir === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} />
    </svg>
  )
}
