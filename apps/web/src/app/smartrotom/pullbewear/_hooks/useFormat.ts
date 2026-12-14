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

/** «6 ene»: day and month only, for «Hasta el …» on a collection band. */
export function useDayMonth() {
  const locale = useLocale()
  return useCallback(
    (iso: string | null | undefined): string => {
      if (!iso) return ""
      const d = new Date(iso)
      if (Number.isNaN(d.getTime())) return ""
      return d.toLocaleDateString(resolveIntlLocale(locale), { day: "numeric", month: "short" })
    },
    [locale],
  )
}
