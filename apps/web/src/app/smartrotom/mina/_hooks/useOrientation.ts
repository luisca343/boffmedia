"use client"

import { useEffect, useState, type RefObject } from "react"

/** Same rule as the CSS: `@container mina (max-width: 759px) and (orientation: portrait)`. */
export const PHONE_MAX_WIDTH = 759

export function isPortraitPhone(width: number, height: number): boolean {
  return width <= PHONE_MAX_WIDTH && height > width
}

/**
 * Watches the element that holds `.mn-app` and says whether it is a portrait phone, so JS can
 * hold the play call until the player turns the device. CSS alone hides the dig layout.
 */
export function useOrientation(ref: RefObject<HTMLElement | null>) {
  const [portraitPhone, setPortraitPhone] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const read = (w: number, h: number) => setPortraitPhone(isPortraitPhone(w, h))
    read(el.clientWidth, el.clientHeight)
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect
      if (box) read(box.width, box.height)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])

  return { portraitPhone }
}
