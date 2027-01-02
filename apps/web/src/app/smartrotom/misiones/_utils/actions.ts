import type { QuestData } from "../_types"
import { objectivesMet, normalizeStatus } from "./status"

/** The three things the website can do to a quest (A17: the game keeps the giver's dialog). */
export type QuestActionKind = "accept" | "abandon" | "finish"

/** What the letter offers for a quest, derived from its status, requirements, objectives and completion kind. */
export interface AvailableActions {
  /** AVAILABLE and not held back by a requirement. */
  accept: boolean
  /** Any ACTIVE quest; it loses its progress, so the letter asks first. */
  abandon: boolean
  /** Only an ACTIVE Instant quest with every objective met (B-93). */
  finish: boolean
  /** An ACTIVE Npc quest with every objective met: it is handed in at the giver, not here (B-92). */
  deliverToGiver: boolean
}

export function availableActions(quest: Pick<QuestData, "status" | "requirements" | "objectives" | "completion" | "storyTransition">): AvailableActions {
  const status = normalizeStatus(quest)
  const ready = objectivesMet(quest)
  return {
    accept: status === "AVAILABLE" && quest.requirements?.available !== false,
    abandon: status === "ACTIVE" && !quest.storyTransition,
    finish: ready && quest.completion === "Instant",
    deliverToGiver: ready && quest.completion === "Npc",
  }
}

/** The codes the API's quest-action relay answers with; the web branches on these first. */
export const PLAYER_OFFLINE_CODE = "MISIONES_PLAYER_OFFLINE"
export const ACTION_INVALID_CODE = "MISIONES_ACTION_INVALID"
export const ACTION_REFUSED_CODE = "MISIONES_ACTION_REFUSED"
export const QUEST_NOT_FOUND_CODE = "MISIONES_QUEST_NOT_FOUND"
export const FINISH_NOT_ALLOWED_CODE = "MISIONES_FINISH_NOT_ALLOWED"

/** Why an action did not happen, as a key into `misiones.actions.errors`. */
export type ActionFailure = "offline" | "refused" | "notAllowed" | "notFound" | "unavailable" | "signedOut" | "noPlayer" | "generic"

/**
 * Never branches on message text: the relay's code first, then the HTTP status for everything the
 * relay does not name (a transport failure is a 503 without a code, a lost session is a 401/403).
 */
export function failureOf(statusCode: number, code?: string): ActionFailure {
  switch (code) {
    case PLAYER_OFFLINE_CODE:
      return "offline"
    case ACTION_REFUSED_CODE:
      return "refused"
    case FINISH_NOT_ALLOWED_CODE:
      return "notAllowed"
    case QUEST_NOT_FOUND_CODE:
      return "notFound"
    case ACTION_INVALID_CODE:
      return "generic"
  }
  switch (statusCode) {
    case 409:
      return "refused"
    case 422:
      return "notAllowed"
    case 404:
      return "notFound"
    case 503:
      return "unavailable"
    case 401:
      return "signedOut"
    case 403:
      return "noPlayer"
    default:
      return "generic"
  }
}

/** What the player is told after a success, read from the status the server returned, not from the button pressed. */
export type ActionOutcome = "accepted" | "finished" | "abandoned" | "neutral"

export function outcomeOf(action: QuestActionKind, status: string | undefined): ActionOutcome {
  if (action === "accept" && status === "ACTIVE") return "accepted"
  if (action === "finish" && status === "COMPLETED") return "finished"
  if (action === "abandon" && (status === "AVAILABLE" || status === "NOT_STARTED")) return "abandoned"
  return "neutral"
}
