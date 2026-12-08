import type { PaperType, QuestData } from "../_types"
import { normalizeStatus } from "./status"

/**
 * Which paper a quest is pinned as. First match wins, in the A2 order: sealed
 * quests are envelopes, finished or failed one-offs are aged, repeatables are
 * tear-off strips, several objectives make a checklist, the rest is a letter.
 */
export function paperType(quest: Pick<QuestData, "status" | "requirements" | "repeatable" | "objectives">): PaperType {
  const status = normalizeStatus(quest)
  if (status === "LOCKED") return "envelope"
  if ((status === "COMPLETED" && !quest.repeatable) || status === "FAILED") return "aged"
  if (quest.repeatable) return "strip"
  if ((quest.objectives?.length ?? 0) > 1) return "checklist"
  return "letter"
}

/** Literal classes, so the JIT can see every one of them. */
export const PAPER_CLASS: Record<PaperType, string> = {
  envelope: "ms-pp ms-papel-sobre ms-sobre-solapa",
  aged: "ms-pp ms-papel-viejo",
  strip: "ms-pp ms-papel-tira ms-tabs-corte",
  checklist: "ms-pp ms-papel-ficha ms-ck",
  letter: "ms-pp ms-papel-carta ms-oreja",
}
