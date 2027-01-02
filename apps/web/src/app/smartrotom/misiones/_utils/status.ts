import type { QuestData, SealState, SealStatus } from "../_types"

/**
 * The API can also return `NOT_STARTED`, which the board has no seal for: a
 * quest nobody has touched is *Disponible* if the game says its requirements
 * are met, and *Sellada* if they aren't.
 */
export function normalizeStatus(quest: Pick<QuestData, "status" | "requirements">): SealStatus {
  const status = quest.status as string
  if (status === "ACTIVE" || status === "AVAILABLE" || status === "COMPLETED" || status === "FAILED" || status === "LOCKED") {
    return status
  }
  return quest.requirements?.available ? "AVAILABLE" : "LOCKED"
}

/**
 * The same weathering for papers whose text must stay readable (La Trama's wall): the grey
 * lives on a backing layer (`.ms-gasta-*` in the ms plugin), never on the ink above it.
 */
export const STATUS_PAPER_BACKING: Record<SealStatus, string> = {
  ACTIVE: "",
  AVAILABLE: "",
  COMPLETED: "ms-gasta-1",
  FAILED: "ms-gasta-2",
  LOCKED: "ms-gasta-3",
}

/** Board order: what you can do now, then what you could do, then history. */
export const STATUS_ORDER: Record<SealStatus, number> = {
  ACTIVE: 1,
  AVAILABLE: 2,
  COMPLETED: 3,
  FAILED: 4,
  LOCKED: 5,
}

/** True for an ACTIVE quest with at least one objective, every one of them met. */
export function objectivesMet(quest: Pick<QuestData, "status" | "requirements" | "objectives">): boolean {
  if (normalizeStatus(quest) !== "ACTIVE") return false
  const objectives = quest.objectives ?? []
  return objectives.length > 0 && objectives.every((o) => Number.isSafeInteger(o.total) && o.total > 0 && Number.isSafeInteger(o.progress) && o.progress >= o.total)
}

/** Only a hand-in at a character needs a trip. Instant stages may still need a completion request. */
export function isReady(quest: Pick<QuestData, "status" | "requirements" | "objectives" | "completion">): boolean {
  return quest.completion === "Npc" && objectivesMet(quest)
}

export function sealOf(quest: Pick<QuestData, "status" | "requirements" | "objectives" | "completion">): SealState {
  if (isReady(quest)) return "ready"
  switch (normalizeStatus(quest)) {
    case "ACTIVE":
      return "active"
    case "AVAILABLE":
      return "available"
    case "COMPLETED":
      return "completed"
    case "FAILED":
      return "failed"
    default:
      return "locked"
  }
}

/** Seal label as a key into the `misiones` namespace. */
export const SEAL_LABEL_KEY: Record<SealState, string> = {
  available: "status.available",
  active: "status.active",
  ready: "status.ready",
  locked: "status.locked",
  completed: "status.completed",
  failed: "status.failed",
}

/** Wax colour per seal (design `seals`). */
export const SEAL_WAX: Record<SealState, string> = {
  available: "#C2371B",
  active: "#D6A13F",
  ready: "#D6A13F",
  locked: "#9A8F7C",
  completed: "#2F4F7F",
  failed: "#1E1A17",
}

/** Label ink per seal, >= 4.5:1 on the darkest paper (ms-papel-viejo, worst case ~L 0.55: 4.97 and up). */
export const SEAL_INK: Record<SealState, string> = {
  available: "#8E2410",
  active: "#6A4308",
  ready: "#6A4308",
  locked: "#4E463A",
  completed: "#27446F",
  failed: "#24170C",
}

/**
 * The line a ready quest shows about turning it in (D3): at the NPC, instantly,
 * or neutral when the jar does not say. Keys into the `misiones` namespace.
 */
export function completionCopy(
  quest: Pick<QuestData, "completion">,
  giverName?: string | null,
): { key: string; values: { giver: string } } {
  const values = { giver: giverName ?? "" }
  if (quest.completion === "Npc") return { key: "completion.npc", values }
  if (quest.completion === "Instant") return { key: "completion.instant", values }
  return { key: "completion.neutral", values }
}
