import { useEffect } from "react"

/** The document stays visible in the hand renderer. A screen open is not a visibilitychange. */
export function usePhoneOpen(enabled: boolean, read: () => void, close?: () => void) {
  useEffect(() => {
    if (!enabled) return
    window.addEventListener("teras:phone-open", read)
    if (close) window.addEventListener("teras:phone-close", close)
    return () => {
      window.removeEventListener("teras:phone-open", read)
      if (close) window.removeEventListener("teras:phone-close", close)
    }
  }, [enabled, read, close])
}
