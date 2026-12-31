import { useCallback } from "react"
import { useLocale } from "next-intl"
import { intlLocale } from "@boffmedia/ui/locale"

const DATE: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }

/** Prices and order dates of the dealer, in the reader's language. */
export function useDealerFormat() {
  const locale = intlLocale(useLocale())
  const money = useCallback((value: number) => value.toLocaleString(locale) + " ₽", [locale])
  const date = useCallback((value: number) => new Date(value).toLocaleString(locale, DATE), [locale])
  return { money, date }
}
