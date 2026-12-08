"use client"

import { Suspense, useEffect, useLayoutEffect, useRef, type ReactNode } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { useHistoryImport } from "@/components/smartrotom/behavior/media/useHistoryImport"
import { Toast } from "../ui"
import { MiniPlayerDock } from "../player/MiniPlayerDock"
import { TubePlayerHost } from "../player/TubePlayerHost"
import { TubePlayerProvider } from "../player/TubePlayerProvider"
import { TubeBar } from "./TubeBar"

const STORE = "mtb-scroll:"

/**
 * Next does not restore the scroll of an inner scroller, and this shell
 * scrolls its own <main> (D-26). The position of each pathname + search is
 * saved in sessionStorage as it scrolls; Back and Forward put it back once
 * the cached page has rendered. A normal navigation starts at the top.
 */
function ScrollRestorer({ main }: { main: React.RefObject<HTMLElement | null> }) {
  const pathname = usePathname()
  const search = useSearchParams().toString()
  const key = `${pathname}?${search}`
  const keyRef = useRef(key)
  const popped = useRef(false)

  useEffect(() => {
    const onPop = () => {
      popped.current = true
    }
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  useEffect(() => {
    const el = main.current
    if (!el) return
    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        try {
          sessionStorage.setItem(STORE + keyRef.current, String(Math.round(el.scrollTop)))
        } catch {
          // storage unavailable: scroll position just is not remembered
        }
      })
    }
    el.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      el.removeEventListener("scroll", onScroll)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [main])

  useLayoutEffect(() => {
    // Switch the key synchronously with the commit, before the browser reports the clamped scroll of the new page.
    keyRef.current = key
    const el = main.current
    if (!el) return
    let target = 0
    if (popped.current) {
      try {
        target = Number(sessionStorage.getItem(STORE + key)) || 0
      } catch {
        target = 0
      }
    }
    popped.current = false
    el.scrollTop = target
    if (target === 0) return
    // Data may still be arriving: keep trying for about a second until the page is tall enough.
    let tries = 0
    const timer = setInterval(() => {
      tries += 1
      el.scrollTop = target
      if (Math.abs(el.scrollTop - target) < 2 || tries >= 12) clearInterval(timer)
    }, 90)
    return () => clearInterval(timer)
  }, [key, main])

  return null
}

/**
 * MewTube's frame: the scope root, the one-row bar and an inner scrolling
 * main. The RotomNav above is fixed, so the shell takes the rest of the window
 * (SmartRotom's AppWrapper is fixed-height and a window scroll would clip).
 * The player provider wraps it all: the iframe host is a sibling of <main> and
 * the mini player an aside after it (plan D-54).
 */
export function TubeShell({ children }: { children: ReactNode }) {
  const main = useRef<HTMLElement | null>(null)
  useHistoryImport()
  return (
    <TubePlayerProvider>
      <div className="mtb-app relative flex h-[calc((100dvh_-_var(--sr-nav-h,3rem))/var(--mtb-zoom,1))] min-h-0 flex-col overflow-hidden">
        <TubeBar />
        <TubePlayerHost mainRef={main} />
        {/* tabIndex -1: where focus lands when the mini-player closes (never in the Tab order, no ring on a container). */}
        <main ref={main} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto focus:outline-none">
          {children}
        </main>
        <MiniPlayerDock />
        <Suspense fallback={null}>
          <ScrollRestorer main={main} />
        </Suspense>
        <Toast />
      </div>
    </TubePlayerProvider>
  )
}
