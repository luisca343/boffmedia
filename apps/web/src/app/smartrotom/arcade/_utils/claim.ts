import { ApiErrorCode } from "@boffmedia/shared/error-codes"
import { apiErrorCodeFrom } from "@/services/http/core"

/** The server says today's reward was already taken (a retry, another tab). */
export const isAlreadyClaimed = (err: unknown): boolean =>
  apiErrorCodeFrom(err) === ApiErrorCode.ARCADE_STREAK_ALREADY_CLAIMED

export type ClaimButtonState = "signedOut" | "offline" | "claimed" | "pending" | "ready"

export interface ClaimButtonInput {
  signedIn: boolean
  online: boolean
  claimedToday: boolean
  pending: boolean
}

/**
 * What the one claim button shows. Signed out wins (the action is signing in),
 * then claimed (nothing left to do), then offline (disabled), then in flight.
 */
export function claimButtonState({
  signedIn,
  online,
  claimedToday,
  pending,
}: ClaimButtonInput): ClaimButtonState {
  if (!signedIn) return "signedOut"
  if (claimedToday) return "claimed"
  if (pending) return "pending"
  if (!online) return "offline"
  return "ready"
}

/** Where a collected prize lands: Cajas, Objetos (to deliver in game) or the player's Starbank. */
export type PrizeLanding = "cajas" | "objetos" | "starbank"

/**
 * The landing of a reward by its `type` (a free string server-side). Money goes to the
 * Starbank main account; a box is stored unopened; anything else is an item or a Pokémon
 * waiting to be delivered.
 */
export function prizeLanding(type: string): PrizeLanding {
  const kind = String(type).toLowerCase()
  if (kind === "money" || kind === "currency") return "starbank"
  if (kind === "box" || kind === "crate") return "cajas"
  return "objetos"
}
