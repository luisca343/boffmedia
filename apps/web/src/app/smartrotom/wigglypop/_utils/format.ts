import type { IconName } from "../_components/ui/Icon"
import type { WpFormat, WpListingStatus, WpOrderStatus } from "../_types/market.types"

/** The four ways a thing can be sold. Values are i18n key suffixes, not text — resolve with `t()`. */
export const FORMAT_LABEL_KEY: Record<WpFormat, string> = {
  fixed: "status.format.fixed.label",
  auction: "status.format.auction.label",
  offer: "status.format.offer.label",
  trade: "status.format.trade.label",
}

export const FORMAT_ICON: Record<WpFormat, IconName> = {
  fixed: "cart",
  auction: "gavel",
  offer: "handshake",
  trade: "swap",
}

export const FORMAT_HINT_KEY: Record<WpFormat, string> = {
  fixed: "status.format.fixed.hint",
  auction: "status.format.auction.hint",
  offer: "status.format.offer.hint",
  trade: "status.format.trade.hint",
}

/** Seller-side listing state (Mis anuncios). `key` resolves the label via `t()`. */
export const LISTING_STATUS_STYLE: Record<
  WpListingStatus,
  { key: string; text: string; bg: string }
> = {
  activo: { key: "status.listing.activo", text: "text-wp-ok", bg: "bg-wp-money-soft" },
  pausado: { key: "status.listing.pausado", text: "text-wp-warn", bg: "bg-wp-warn-soft" },
  reservado: { key: "status.listing.reservado", text: "text-wp-accent-ink", bg: "bg-wp-accent-soft" },
  vendido: { key: "status.listing.vendido", text: "text-wp-accent-ink", bg: "bg-wp-accent-soft" },
  cancelado: { key: "status.listing.cancelado", text: "text-wp-bad", bg: "bg-wp-bad-soft" },
}

/**
 * Buyer-side order state. These map onto the escrow tracker's three steps:
 * `escrow` = paid & held, `transferido` = the seller says they handed it over,
 * `completado` = the buyer confirmed and the money was released. `reembolsado` and
 * `cancelado` are the off-ramp; `revision` is an open incident (money frozen until an
 * admin rules). The label on `transferido` is an imperative on purpose: at that step the
 * ball is in the *buyer's* court. `key` resolves the label via `t()`.
 */
export const ORDER_STATUS_STYLE: Record<
  WpOrderStatus,
  { key: string; text: string; bg: string }
> = {
  escrow: { key: "status.order.escrow", text: "text-wp-info", bg: "bg-wp-info-soft" },
  transferido: { key: "status.order.transferido", text: "text-wp-accent-ink", bg: "bg-wp-accent-soft" },
  completado: { key: "status.order.completado", text: "text-wp-ok", bg: "bg-wp-money-soft" },
  cancelado: { key: "status.order.cancelado", text: "text-wp-ink-2", bg: "bg-wp-sunken" },
  reembolsado: { key: "status.order.reembolsado", text: "text-wp-ink-2", bg: "bg-wp-sunken" },
  revision: { key: "status.order.revision", text: "text-wp-bad", bg: "bg-wp-bad-soft" },
}

export const ESCROW_STEP_KEYS = [
  "status.escrowStep.held",
  "status.escrowStep.transfer",
  "status.escrowStep.released",
] as const

/** Which of the three tracker steps an order is standing on. -1 = refunded/off-ramp. */
export function escrowStep(status: WpOrderStatus): number {
  if (status === "cancelado" || status === "reembolsado") return -1
  if (status === "completado") return 2
  if (status === "transferido" || status === "revision") return 1
  return 0
}

export { timeAgo } from "@boffmedia/ui/format"

/**
 * Every figure in the app goes through `fmt`: a rounded integer, no symbol, grouped ALWAYS.
 * The shared `formatNumber` follows the locale's minimum grouping, so Spanish writes «9400»
 * beside «12.600» in the same grid; a price list has to read as one column, so Wigglypop
 * groups every thousand («₽9.400»). `es` stays the default for callers without a locale.
 */
export function fmt(n: number, locale: string = "es"): string {
  if (!Number.isFinite(n)) return "—"
  // `+0` collapses -0: Math.round(-0.4) is -0, which Intl renders as "-0".
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: true }).format(Math.round(n) + 0)
}

/** A rate as a percentage with at most one decimal: 0.025 → «2,5». Never rounds 2,5 up to 3. */
export function pct(rate: number, locale: string = "es"): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(rate * 100)
}

/** An auction's remaining time. Under an hour it counts seconds and turns urgent.
 *  `overLabel` is the caller's translated string for the "ended" state. */
export function countdown(
  endsAt: string | Date,
  overLabel: string,
): { text: string; urgent: boolean; over: boolean } {
  const secs = Math.floor((new Date(endsAt).getTime() - Date.now()) / 1000)
  if (secs <= 0) return { text: overLabel, urgent: false, over: true }
  const d = Math.floor(secs / 86400)
  const h = Math.floor((secs % 86400) / 3600)
  const m = Math.floor((secs % 3600) / 60)
  const s = secs % 60
  if (d > 0) return { text: `${d}d ${h}h`, urgent: false, over: false }
  const pad = (n: number) => String(n).padStart(2, "0")
  return { text: `${pad(h)}:${pad(m)}:${pad(s)}`, urgent: secs < 3600, over: false }
}
