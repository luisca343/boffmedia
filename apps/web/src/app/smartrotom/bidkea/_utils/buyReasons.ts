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
