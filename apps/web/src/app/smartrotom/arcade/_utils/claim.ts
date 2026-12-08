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
