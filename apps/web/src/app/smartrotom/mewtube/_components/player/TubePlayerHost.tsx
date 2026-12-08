"use client"

import { useLayoutEffect, type RefObject } from "react"
import { clipInsets } from "../../_utils/playerDock"
import { cx } from "../ui"
import { useTubePlayer } from "./TubePlayerProvider"

/**
 * The persistent iframe host (plan D-54), a sibling of <main> that is never
 * reparented: moving an iframe reloads it. While a watch page owns the slot
 * the host is laid over the slot's box and clipped to the visible part of
 * <main>; docked, it is the video of the mini player in the corner. It sits
 * before <main> in the DOM so the watch page's control strip paints above it.
 */
export function TubePlayerHost({ mainRef }: { mainRef: RefObject<HTMLElement | null> }) {
  const { hostRef, mode, slotEl } = useTubePlayer()

  useLayoutEffect(() => {
    const host = hostRef.current
    if (!host) return
    if (mode !== "slot" || !slotEl) {
      host.removeAttribute("style")
      return
    }
    let frame = 0
    let last = ""
    // One read of three rectangles per frame, a write only when one moved: it follows scroll of <main>, window
    // resize and any layout shift above the player without chasing each cause.
    const place = () => {
      const parent = host.parentElement
      if (parent) {
        const s = slotEl.getBoundingClientRect()
        const p = parent.getBoundingClientRect()
        const m = (mainRef.current ?? parent).getBoundingClientRect()
        const fullscreen = document.fullscreenElement === host
        const key = [s.left, s.top, s.width, s.height, p.left, p.top, m.left, m.top, m.right, m.bottom, fullscreen].join()
        if (key !== last) {
          last = key
          if (fullscreen) {
            host.style.clipPath = "none"
          } else {
            const c = clipInsets(s, m)
            // Rects come back in screen px; on a big screen the app is zoomed (--mtb-zoom), so the
            // px written here get multiplied again. The parent's drawn width over its layout width
            // is that zoom (1 everywhere else, browser zoom included).
            const z = parent.offsetWidth ? p.width / parent.offsetWidth : 1
            host.style.left = `${(s.left - p.left) / z}px`
            host.style.top = `${(s.top - p.top) / z}px`
            host.style.width = `${s.width / z}px`
            host.style.height = `${s.height / z}px`
            host.style.visibility = s.width > 0 && s.height > 0 ? "visible" : "hidden"
            host.style.clipPath = `inset(${c.top / z}px ${c.right / z}px ${c.bottom / z}px ${c.left / z}px)`
          }
        }
      }
      frame = requestAnimationFrame(place)
    }
    place()
    return () => {
      cancelAnimationFrame(frame)
      host.removeAttribute("style")
    }
  }, [mode, slotEl, hostRef, mainRef])

  return (
    <div
      ref={hostRef}
      data-mode={mode}
      className={cx(
        "overflow-hidden bg-black [&_iframe]:h-full [&_iframe]:w-full",
        mode === "closed" && "hidden",
        mode === "slot" && "absolute left-0 top-0 rounded-mtb-2xl",
        mode === "docked" &&
          "absolute bottom-[88px] right-6 z-30 aspect-video w-mtb-dock rounded-t-[16px] shadow-mtb-dock mtb-short:w-mtb-dock-short",
      )}
    />
  )
}
