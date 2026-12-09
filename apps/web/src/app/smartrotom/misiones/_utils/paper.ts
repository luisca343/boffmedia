import type { PaperType, QuestData } from "../_types"
import { isReady, normalizeStatus } from "./status"

/** Everything `paperType` reads, so callers can pass a quest or a hand-built stand-in. */
type PaperQuest = Pick<QuestData, "status" | "requirements" | "repeatable" | "objectives"> &
  Partial<Pick<QuestData, "nextQuest" | "completion">>

/** A long account book: from this many objectives on, the quest is a ledger, not a checklist. */
export const LEDGER_OBJECTIVES = 5

/** A sealed quest that waits on this many other quests is a bound medal case, not a single envelope. */
export const MEDAL_REQUIRED_QUESTS = 2

/**
 * Which paper a quest is pinned as. First match wins; each step is a real quest field.
 *
 * A2 order, extended (SL7, owner review 2026-12-09):
 *  1. LOCKED: waits on several quests -> medal; otherwise envelope.
 *  2. COMPLETED and not repeatable -> aged. FAILED -> failed.
 *  3. READY (every objective met, to be handed in) -> ready.
 *  4. repeatable -> strip.
 *  5. several objectives: five or more -> ledger; part of a chain (`nextQuest`) -> lab; otherwise checklist.
 *  6. closes by itself on the last objective (`completion: Instant`) -> pad.
 *  7. the rest -> letter.
 *
 * `unknown` (the folded, undiscovered step) has no field in the quest data, so it is never derived.
 */
export function paperType(quest: PaperQuest): PaperType {
  const status = normalizeStatus(quest)
  if (status === "LOCKED") return (quest.requirements?.requiredQuests?.length ?? 0) >= MEDAL_REQUIRED_QUESTS ? "medal" : "envelope"
  if (status === "FAILED") return "failed"
  if (status === "COMPLETED" && !quest.repeatable) return "aged"
  if (isReady(quest)) return "ready"
  if (quest.repeatable) return "strip"
  const objectives = quest.objectives?.length ?? 0
  if (objectives >= LEDGER_OBJECTIVES) return "ledger"
  if (objectives > 1) return (quest.nextQuest ?? -1) > 0 ? "lab" : "checklist"
  if (quest.completion === "Instant") return "pad"
  return "letter"
}

/** Literal classes, so the JIT can see every one of them. */
export const PAPER_CLASS: Record<PaperType, string> = {
  letter: "ms-pp ms-papel-carta ms-oreja",
  checklist: "ms-pp ms-papel-ficha ms-ck",
  lab: "ms-pp ms-papel-ficha ms-papel-lab ms-ck",
  ledger: "ms-pp ms-papel-libro ms-ck",
  pad: "ms-pp ms-papel-bloc",
  ready: "ms-pp ms-papel-rosa",
  strip: "ms-pp ms-papel-tira ms-tabs-corte",
  envelope: "ms-pp ms-papel-sobre ms-sobre-solapa",
  medal: "ms-pp ms-papel-medalla",
  aged: "ms-pp ms-papel-viejo",
  failed: "ms-pp ms-papel-fallida",
  unknown: "ms-pp ms-papel-oculto",
}
