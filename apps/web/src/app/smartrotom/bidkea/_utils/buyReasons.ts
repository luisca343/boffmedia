/** Why «Pagar» is blocked, in the order the reasons are checked: the first that applies wins. */
export const BUY_REASON_ORDER = ["offline", "signedOut", "unlinked", "noAccount"] as const
export type BuyReason = (typeof BUY_REASON_ORDER)[number]

export interface BuyState {
  /** Socket state: false while the game connection is down. */
  online: boolean
  signedIn: boolean
  /** A Minecraft player is linked to the session. */
  linked: boolean
  /** The player has a StarBank account. `undefined` while still unknown: never blocks. */
  hasAccount: boolean | undefined
}

/**
 * The one reason line to show, or null when buying is allowed. The caller maps the id to its copy
 * (`buy.reasons.<id>`), so the panel footer, the pay footer and «Ver en grande» always agree.
 */
export function buyBlockedReason(state: BuyState): BuyReason | null {
  if (!state.online) return "offline"
  if (!state.signedIn) return "signedOut"
  if (!state.linked) return "unlinked"
  if (state.hasAccount === false) return "noAccount"
  return null
}

/** Why «Regalar a …» is blocked inside the gift dialog, in the order the reasons are checked. */
export const GIFT_REASON_ORDER = ["gone", "noRecipient", "self", "unknown", "noAccount", "short"] as const
export type GiftReason = (typeof GIFT_REASON_ORDER)[number]

/** What the server refused for the current recipient (a new recipient clears it). */
export type GiftRefusal = "gone" | "self" | "unknown" | "noAccount"

export interface GiftState {
  /** The chosen recipient's uuid, or null while none is picked. */
  recipientUuid: string | null
  /** The sender's own uuid: a gift to yourself is refused before it is sent. */
  selfUuid: string | null
  /** The piece's price (a gift is always one unit). */
  price: number
  /** Main StarBank balance: undefined while loading (never blocks), null without an account. */
  balance: number | null | undefined
  /** The server's last refusal for this recipient, if any. */
  refused: GiftRefusal | null
}

/**
 * The one reason line under the gift summary, or null when it can be sent (RF-72). The buy reasons
 * (offline, signed out, unlinked, no account of your own) are checked first by the caller: the
 * dialog only opens when buying is allowed.
 */
export function giftBlockedReason(state: GiftState): GiftReason | null {
  if (state.refused === "gone") return "gone"
  if (!state.recipientUuid) return "noRecipient"
  if (state.recipientUuid === state.selfUuid) return "self"
  if (state.refused) return state.refused
  if (typeof state.balance === "number" && state.balance < state.price) return "short"
  return null
}
