const THIN = "\u202f" // narrow no-break space: groups thousands without a line break
const NBSP = "\u00a0"

/**
 * "1 150 ₽": whole number, narrow no-break space between thousands, no-break space before the
 * symbol. Copied from StarBank's formatter so Bidkea imports nothing across app folders.
 */
export function fmtMoney(n: number): string {
  const v = Math.round(Number.isFinite(n) ? n : 0)
  const digits = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, THIN)
  return `${v < 0 ? "\u2212" : ""}${digits}${NBSP}₽`
}
