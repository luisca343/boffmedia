/**
 * Price maths the screens share. Pure, with the SERVER's constants passed in (from
 * `useConfig()` -> `WpConfig`): the web never holds a second copy of the fee rate or
 * the good-price band.
 */

/**
 * The protection fee, charged to the buyer on top of the subtotal. Same formula as the
 * API's `computeFee`, so the line shown in the dialog equals the amount charged.
 */
export function protection(subtotal: number, feeRate: number): number {
  return Math.round(subtotal * feeRate)
}

/**
 * «Buen precio»: the ask is at least `pct` percent below the valuation.
 *
 * `value` is the reference: the server valuation for a Pokémon, the catalogue
 * `refPrice` for an item (per unit, with `price` the unit price). Returns `null` when
 * there is no reference to compare against (item without `refPrice`, valuation 0), so
 * the card shows nothing rather than a verdict it cannot justify; otherwise
 * `{ good, pct }` with `pct` the signed distance (negative = under the reference).
 */
export function goodPrice(
  price: number,
  value: number | null | undefined,
  pct: number,
): { good: boolean; pct: number } | null {
  if (!value || value <= 0 || !Number.isFinite(price) || price < 0) return null
  const diff = Math.round(((price - value) / value) * 100)
  return { good: diff <= -pct, pct: diff }
}
