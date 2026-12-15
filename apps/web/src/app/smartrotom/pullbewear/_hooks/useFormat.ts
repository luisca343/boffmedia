"use client"

import { useCallback } from "react"
import { useLocale } from "next-intl"
import { intlLocale as resolveIntlLocale } from "@boffmedia/ui/locale"

/** A short, locale-aware date for the wardrobe and Recogida rows. */
export function useDateLabel() {
  const locale = useLocale()
  return useCallback(
    (iso: string | null | undefined): string => {
      if (!iso) return ""
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return ""
      return d.toLocaleDateString(resolveIntlLocale(locale), { day: "numeric", month: "short", year: "numeric" })
    },
    [locale],
  )
}

/**
 * «6 ene»: day and month of the LAST selling day, for «Hasta el …» on the collection band. A sale ends
 * at an instant (usually 00:00 UTC), so the day shown is the one holding the moment just before it, in
 * UTC, the same for every player: a 00:00 UTC end on the 21st reads «20 dic» in Madrid and Mexico alike.
 */
export function useDayMonth() {
  const locale = useLocale()
  return useCallback(
    (iso: string | null | undefined): string => {
      if (!iso) return ""
      const end = new Date(iso).getTime()
      if (Number.isNaN(end)) return ""
      return new Date(end - 1).toLocaleDateString(resolveIntlLocale(locale), { day: "numeric", month: "short", timeZone: "UTC" })
    },
    [locale],
  )
}
