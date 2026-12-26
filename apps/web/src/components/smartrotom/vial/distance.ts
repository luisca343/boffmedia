/**
 * Distances as the road signs of the world write them: metres, in tens from twenty on, and kilometres with one
 * decimal from a kilometre («1 km» on a scale bar, with `whole`). One block is one metre. The unit is the caller's message key, never text built here.
 */
export function roadDistance(blocks: number, locale: string, whole = false): { value: string; unit: "m" | "km" } {
  const metres = Math.max(0, Math.round(blocks))
  const rounded = metres < 20 ? metres : Math.round(metres / 10) * 10
  if (rounded < 1000) return { value: String(rounded), unit: "m" }
  const km = new Intl.NumberFormat(locale, { minimumFractionDigits: whole ? 0 : 1, maximumFractionDigits: 1 }).format(metres / 1000)
  return { value: km, unit: "km" }
}
