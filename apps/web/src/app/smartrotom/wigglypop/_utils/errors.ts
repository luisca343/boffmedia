import { ApiError, apiErrorCodeFrom } from "@/services/http/core"

/**
 * Server error code -> locale key (under the `wigglypop` namespace). Views show the
 * translated string, never the server's raw text: the code is the contract, the wording
 * is ours (and bilingual).
 *
 * The codes are string literals on purpose: the generated `ApiErrorCode` enum lands with
 * `pnpm generate:shared`, and this file must not wait for it. Keep the list equal to the
 * `WP_*` entries of `apps/api/src/common/errors/catalog.json`.
 */
const KEY_BY_CODE: Record<string, string> = {
  WP_INSUFFICIENT_FUNDS: "errors.insufficientFunds",
  WP_LISTING_UNAVAILABLE: "errors.listingUnavailable",
  WP_MON_GONE: "errors.monGone",
  WP_OWN_LISTING: "errors.ownListing",
  WP_ORDER_STATE_LOCKED: "errors.orderLocked",
  WP_CUSTODY_TAKE_FAILED: "errors.takeFailed",
  WP_ALREADY_LISTED: "errors.alreadyListed",
  WP_AUCTION_BOUNDS: "errors.auctionBounds",
  WP_STATUS_TRANSITION: "errors.statusTransition",
  WP_BID_TOO_LOW: "errors.bidTooLow",
  WP_AUCTION_ENDED: "errors.auctionEnded",
  WP_OFFER_EXPIRED: "errors.offerExpired",
  WP_TRADE_STATE_LOCKED: "errors.tradeLocked",
  WP_SAVED_LIMIT: "errors.savedLimit",
}

export const WP_GENERIC_ERROR_KEY = "errors.generic"

/** The locale key to show for a failed call: the code's own, else the generic one. */
export function wpErrorKey(error: unknown): string {
  const code = apiErrorCodeFrom(error)
  return (code && KEY_BY_CODE[code]) || WP_GENERIC_ERROR_KEY
}

/** The raw server code, for views that branch (e.g. «Ver parecidos» on an unavailable listing). */
export function wpErrorCode(error: unknown): string | undefined {
  return apiErrorCodeFrom(error)
}

/**
 * Did the read fail because the thing is not there (the server answers 404)?
 * Only that may be told as «ya no existe»: a 500, a timeout or no network is a failed load
 * and gets «No hemos podido cargar» with Reintentar.
 */
export function wpIsNotFound(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false
  return error.statusCode === 404
}
