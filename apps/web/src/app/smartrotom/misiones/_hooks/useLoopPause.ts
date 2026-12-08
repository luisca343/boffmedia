"use client"

import { useEffect, type RefObject } from "react"

/**
 * Pauses the board's infinite animations whenever nobody can see them (DD-10).
 * Every `.ms-loop` under `rootRef` gets `data-ms-off` while it is off screen
 * (one IntersectionObserver, re-scanned as loops mount), and the root gets
 * `data-ms-hidden` while the tab is hidden. The CSS does the pausing.
 */
export function useLoopPause(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const observed = new Set<Element>()
    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting) entry.target.removeAttribute("data-ms-off")
              else entry.target.setAttribute("data-ms-off", "")
            }
          })

    const scan = () => {
      if (!io) return
      const live = new Set<Element>(root.querySelectorAll(".ms-loop"))
      live.forEach((el) => {
        if (observed.has(el)) return
        observed.add(el)
        io.observe(el)
      })
      observed.forEach((el) => {
        if (live.has(el)) return
        observed.delete(el)
        io.unobserve(el)
      })
    }

    const syncHidden = () => {
      if (document.hidden) root.setAttribute("data-ms-hidden", "")
      else root.removeAttribute("data-ms-hidden")
    }

    scan()
    syncHidden()
    const mo = new MutationObserver(scan)
    mo.observe(root, { childList: true, subtree: true })
    document.addEventListener("visibilitychange", syncHidden)

    return () => {
      mo.disconnect()
      io?.disconnect()
      document.removeEventListener("visibilitychange", syncHidden)
      root.removeAttribute("data-ms-hidden")
    }
  }, [rootRef])
}
