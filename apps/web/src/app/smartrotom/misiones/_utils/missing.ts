import type { IDialogue, Missing, QuestData } from "../_types"
import { normalizeStatus } from "./status"

const raw = (entry: unknown) => (typeof entry === "string" ? entry : JSON.stringify(entry))

/**
 * What a sealed quest still needs («Te falta»). Wording of time and faction is
 * OQ-01: the raw value goes through and the screen decides the sentence.
 */
export function missingFor(quest: QuestData, quests: QuestData[], dialogs: IDialogue[]): Missing[] {
  const req = quest.requirements
  if (!req || normalizeStatus(quest) !== "LOCKED") return []
  const out: Missing[] = []

  for (const id of req.requiredQuests ?? []) {
    const required = quests.find((q) => q.id === id)
    if (required?.status === "COMPLETED") continue
    out.push({ kind: "quest", id, name: required?.name ?? `#${id}` })
  }

  for (const dialogId of req.requiredDialogs ?? []) {
    const dialog = dialogs.find((d) => d.id === dialogId)
    out.push({ kind: "dialog", dialogId, npcName: dialog?.npcLocations?.[0]?.name ?? null })
  }

  if ((req.requiredLevel ?? 0) > 0) out.push({ kind: "level", level: req.requiredLevel })
  if ((req.requiredTime ?? 0) > 0) out.push({ kind: "time", raw: String(req.requiredTime) })
  for (const entry of req.factionRequirements ?? []) out.push({ kind: "faction", raw: raw(entry) })
  for (const entry of req.scoreboardRequirements ?? []) out.push({ kind: "scoreboard", raw: raw(entry) })

  return out
}
