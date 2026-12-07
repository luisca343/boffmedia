import { intlLocale } from "@boffmedia/ui/locale"

/**
 * YouTube region for the active locale (D-12): the region of the locale's
 * likely subtags, so es gives ES and en gives US. Never a literal.
 */
export function regionOf(locale?: string | null): string {
  try {
    return new Intl.Locale(intlLocale(locale)).maximize().region ?? "US"
  } catch {
    return "US"
  }
}

/** The region's name in the viewer's language: "España" / "Spain". Empty when the runtime cannot name it. */
export function regionName(region: string, locale?: string | null): string {
  try {
    return new Intl.DisplayNames([intlLocale(locale)], { type: "region" }).of(region) ?? ""
  } catch {
    return ""
  }
}
