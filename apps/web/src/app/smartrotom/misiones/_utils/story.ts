import type { QuestData } from "../_types"

const inStory = (id: number) => Number.isInteger(id) && id >= 10010 && id <= 10017

/** Input is the server's player projection. Keep the actual stage id for interactions. */
export function groupStory(rows: QuestData[]): QuestData[] {
  const stages = rows.filter(q => inStory(q.id)).sort((a,b) => a.id-b.id)
  if (!stages.length) return rows
  const rest = rows.filter(q => !inStory(q.id))
  const past = stages.filter(q => q.status === "COMPLETED")
  const ended = past.find(q => q.id === 10017)
  const current = ended ?? stages.find(q => q.status === "ACTIVE")
    ?? stages.find(q => q.status === "AVAILABLE") ?? past[past.length - 1]
  if (!current) return rest
  const between = !ended && current.status === "COMPLETED"
  const visited = past.filter(q => q.id < current.id || (q.id === current.id && current.status === "COMPLETED"))
  const row: QuestData = {
    ...current,
    name: visited[0]?.name ?? current.name,
    nextQuest: -1,
    rewards: [],
    completeText: "",
    storyHistory: current.storyHistory ?? visited.map(q => q.name),
    ...(between ? { status: "ACTIVE" as QuestData["status"], objectives: [], completion: undefined, storyTransition: true } : {}),
  }
  rest.splice(rows.findIndex(q => inStory(q.id)),0,row)
  return rest
}

/** A pin follows the current step, but never resolves to an unrelated story. */
export function currentStage(id: number, quests: QuestData[]): number {
  return inStory(id) ? quests.find(q => inStory(q.id))?.id ?? id : id
}
