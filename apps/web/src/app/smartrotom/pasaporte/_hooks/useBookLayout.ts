"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { layoutFor, type BookLayout } from "../_utils/layout"

interface Size {
  w: number
  h: number
}

/**
 * The book's layout for the space it is actually given.
 *
 * ONE ResizeObserver on the stage element, never `window`: in the game the browser window and
 * the box SmartRotom gives the app are different things (the RotomNav takes 3rem), and a
 * resize of a split pane or a zoom change fires no window event at all.
 *
 * Attach `stageRef` to the book's outer container — the element that holds the stage AND the
 * bottom bar (and the visitor bar, whose height goes in `visitorBar`). `layoutFor` subtracts the
 * bar itself, so the observed height must include it.
 *
 * Before the first measure the size is 0×0, which `layoutFor` answers with `wide` at scale 1
 * (the same first paint as the prototype); the real mode lands one frame later.
 */
export function useBookLayout(visitorBar = 0): {
  layout: BookLayout
  stageRef: (el: HTMLElement | null) => void
} {
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  const observer = useRef<ResizeObserver | null>(null)

  const stageRef = useCallback((el: HTMLElement | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!el) return

    const measure = () => {
      const w = el.clientWidth
      const h = el.clientHeight
      // Ignore an unchanged size, and a collapsed one (a hidden tab reports 0×0).
      setSize((prev) => (!w || !h || (prev.w === w && prev.h === h) ? prev : { w, h }))
    }
    measure()

    if (typeof ResizeObserver === "undefined") return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    observer.current = ro
  }, [])

  useEffect(() => () => observer.current?.disconnect(), [])

  const layout = useMemo(() => layoutFor(size.w, size.h, { visitorBar }), [size.w, size.h, visitorBar])

  return { layout, stageRef }
}
