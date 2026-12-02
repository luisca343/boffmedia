"use client"

import { useEffect, useState } from "react"

type Options = {
  /** Scroll offset past which the header compacts. */
  enter?: number
  /** Offset below which it expands again. The gap between the two is the hysteresis. */
  exit?: number
  /**
   * Minimum scrollable distance before compacting is allowed. The header sits OUTSIDE
   * the scroll container, so shrinking it grows the container: on a short page that
   * clamps `scrollTop` back under `exit` and the header would flap open and shut.
   */
  minRoom?: number
}

/**
 * Compact/expanded state for a header driven by an element's own scroll (not window).
 * rAF-throttled, passive listener, hysteresis between `enter` and `exit`.
 */
export function useCompactOnScroll(el: HTMLElement | null, { enter = 56, exit = 12, minRoom = 260 }: Options = {}) {
  const [compact, setCompact] = useState(false)

  useEffect(() => {
    if (!el) return
    let frame = 0
    let current = false

    const evaluate = () => {
      frame = 0
      const y = el.scrollTop
      let next = current
      if (!current && y > enter && el.scrollHeight - el.clientHeight > minRoom) next = true
      else if (current && y < exit) next = false
      if (next !== current) {
        current = next
        setCompact(next)
      }
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(evaluate)
    }

    el.addEventListener("scroll", onScroll, { passive: true })
    evaluate()
    return () => {
      el.removeEventListener("scroll", onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [el, enter, exit, minRoom])

  return compact
}
