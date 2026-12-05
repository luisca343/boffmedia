"use client"

import * as React from "react"

/**
 * Dependency-free windowing for long lists.
 *
 * Scope: FIXED row height, and the PAGE as the scroll container — the layout a
 * document-layout tool gets (`--tool-sticky-top` says where the sticky bar
 * sits). Inside an internal scroll region this would need that region's
 * scrollTop instead; not supported here on purpose.
 */

/** Pure: the half-open index range `[start, end)` to render. */
export function windowRange(input: {
  count: number
  rowHeight: number
  /** Px from the top of the list's box to the first visible pixel. Negative
   *  or zero means the list starts in view. */
  scrollOffset: number
  viewportHeight: number
  overscan?: number
}): { start: number; end: number } {
  const { count, rowHeight, scrollOffset, viewportHeight, overscan = 6 } = input
  if (count <= 0 || rowHeight <= 0) return { start: 0, end: 0 }
  const first = Math.min(count - 1, Math.max(0, Math.floor(Math.max(0, scrollOffset) / rowHeight)))
  const visible = Math.ceil(Math.max(0, viewportHeight) / rowHeight)
  const start = Math.max(0, first - overscan)
  const end = Math.min(count, first + visible + overscan)
  return { start, end: Math.max(start, end) }
}

/** Reads a `--tool-*` length token from the document root, in px. Accepts px and
 *  rem (`--tool-bar-h` is rem; rem resolves against the root font-size). 0 when
 *  unset or any other unit. */
function readPxVar(name: string): number {
  if (typeof window === "undefined") return 0
  const root = document.documentElement
  const raw = getComputedStyle(root).getPropertyValue(name).trim()
  const n = Number.parseFloat(raw)
  if (!Number.isFinite(n)) return 0
  if (raw.endsWith("px")) return n
  if (raw.endsWith("rem")) {
    const rootPx = Number.parseFloat(getComputedStyle(root).fontSize)
    return n * (Number.isFinite(rootPx) ? rootPx : 16)
  }
  return 0
}

export interface WindowedListOptions {
  count: number
  rowHeight: number
  overscan?: number
}

/**
 * Attach `ref` to the list's container. Returns the rows to render plus the
 * spacer heights that keep the scrollbar honest.
 *
 * The visible top of the list is measured against the sticky chrome: a bar
 * stuck at `--tool-sticky-top` of height `--tool-bar-h` covers the first rows,
 * so they count as off-screen.
 */
export function useWindowedList<E extends HTMLElement = HTMLDivElement>({
  count,
  rowHeight,
  overscan = 6,
}: WindowedListOptions) {
  const ref = React.useRef<E>(null)
  const [range, setRange] = React.useState({ start: 0, end: Math.min(count, 40) })

  React.useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const el = ref.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const chrome = readPxVar("--tool-sticky-top") + readPxVar("--tool-bar-h")
      const next = windowRange({
        count,
        rowHeight,
        overscan,
        scrollOffset: chrome - rect.top,
        viewportHeight: window.innerHeight - chrome,
      })
      setRange((prev) => (prev.start === next.start && prev.end === next.end ? prev : next))
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    window.addEventListener("scroll", schedule, { passive: true })
    window.addEventListener("resize", schedule)
    return () => {
      window.removeEventListener("scroll", schedule)
      window.removeEventListener("resize", schedule)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [count, rowHeight, overscan])

  const start = Math.min(range.start, count)
  const end = Math.min(range.end, count)
  return {
    ref,
    /** Indices to render, in order. */
    indices: Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i),
    /** Height of the spacer above the rendered rows. */
    padTop: start * rowHeight,
    /** Height of the spacer below the rendered rows. */
    padBottom: Math.max(0, count - end) * rowHeight,
  }
}

/**
 * Pure show-more math for card grids: how many items to show, and whether
 * there are more. Pair with `useShowMore` for the state.
 */
export function showMoreSlice<T>(items: readonly T[], visibleCount: number) {
  const n = Math.max(0, Math.min(visibleCount, items.length))
  return { visible: items.slice(0, n), hasMore: n < items.length, remaining: items.length - n }
}

/** Reveal `step` more items at a time. Resets when `items` changes length down. */
export function useShowMore<T>(items: readonly T[], step: number) {
  const [count, setCount] = React.useState(step)
  const { visible, hasMore, remaining } = showMoreSlice(items, count)
  return {
    visible,
    hasMore,
    remaining,
    showMore: () => setCount((c) => c + step),
    reset: () => setCount(step),
  }
}

export interface VirtualRowsProps {
  count: number
  rowHeight: number
  overscan?: number
  /** Renders one row. Must return a single element (a `<tr>` inside a
   *  `<tbody>`, or a `<div>` in a list). */
  renderRow: (index: number) => React.ReactNode
  /** Columns the spacer rows span. Only used when `as="tbody"`. */
  colSpan?: number
  /** `tr` rows with spacers (default, for a DkTable body) or plain divs. */
  as?: "tr" | "div"
}

/**
 * Drop-in row windowing for a `DkTable` body or a plain list. Renders spacer
 * rows/divs so the scrollbar matches the full count. Use it inside the table's
 * `<tbody>`, not around it, and only for lists over ~150 rows: below that the
 * plain map is cheaper and simpler.
 */
export function VirtualRows({ count, rowHeight, overscan, renderRow, colSpan = 1, as = "tr" }: VirtualRowsProps) {
  // The zero-height first element is the measuring anchor: its top is the top
  // of the list, which is what the window is computed against.
  const { ref, indices, padTop, padBottom } = useWindowedList<HTMLElement>({ count, rowHeight, overscan })
  if (as === "div") {
    return (
      <>
        <div aria-hidden ref={ref as React.Ref<HTMLDivElement>} style={{ height: 0 }} />
        <div aria-hidden style={{ height: padTop }} />
        {indices.map((i) => (
          <React.Fragment key={i}>{renderRow(i)}</React.Fragment>
        ))}
        <div aria-hidden style={{ height: padBottom }} />
      </>
    )
  }
  return (
    <>
      <tr aria-hidden ref={ref as unknown as React.Ref<HTMLTableRowElement>} style={{ height: 0 }}>
        <td colSpan={colSpan} style={{ height: 0, padding: 0, border: 0 }} />
      </tr>
      {padTop > 0 && (
        <tr aria-hidden>
          <td colSpan={colSpan} style={{ height: padTop, padding: 0, border: 0 }} />
        </tr>
      )}
      {indices.map((i) => (
        <React.Fragment key={i}>{renderRow(i)}</React.Fragment>
      ))}
      {padBottom > 0 && (
        <tr aria-hidden>
          <td colSpan={colSpan} style={{ height: padBottom, padding: 0, border: 0 }} />
        </tr>
      )}
    </>
  )
}
