import type { ChainLink, IDialogue, NPC, QuestData, SealStatus } from "../_types"
import type { NpcLocation } from "@/types/misiones"
import { normalizeStatus, STATUS_ORDER } from "./status"

/** How far along a quest is, counted over every objective it carries. */
export function questProgress(quest: QuestData) {
  const objectives = quest.objectives ?? []
  const done = objectives.filter((o) => o.progress >= o.total).length
  const value = objectives.reduce((sum, o) => sum + Math.min(o.progress, o.total), 0)
  const max = objectives.reduce((sum, o) => sum + o.total, 0)
  return {
    done,
    total: objectives.length,
    pct: max > 0 ? Math.round((value / max) * 100) : 0,
  }
}

/** The one line the tracked-quest card puts under "SIGUIENTE". */
export function nextObjective(quest: QuestData) {
  return (quest.objectives ?? []).find((o) => o.progress < o.total)
}

export function questCounts(quests: QuestData[]) {
  const counts: Record<string, number> = { ALL: quests.length }
  for (const quest of quests) {
    const status = normalizeStatus(quest)
    counts[status] = (counts[status] ?? 0) + 1
  }
  return counts
}

export function sortByStatus(quests: QuestData[]) {
  return [...quests].sort((a, b) => STATUS_ORDER[normalizeStatus(a)] - STATUS_ORDER[normalizeStatus(b)])
}

export const npcForQuest = (npcs: NPC[], quest: Pick<QuestData, "dialogId">) =>
  npcs.find((npc) => npc.dialogId === quest.dialogId)

export const dialogForQuest = (dialogs: IDialogue[], quest: Pick<QuestData, "id">) =>
  dialogs.find((dialog) => dialog.questId === quest.id)

/**
 * The rope between papers. The game stores the forward link on the quest
 * (`nextQuest`) and the backward one in its requirements (`requiredQuests`), so
 * a chain is walked forward from `nextQuest` and back through whichever quest
 * names this one as required. `seen` guards the cycle a bad quest file can hold.
 */
export function chainFor(quest: QuestData, quests: QuestData[]): ChainLink[] {
  const byId = new Map(quests.map((q) => [q.id, q]))
  const links: ChainLink[] = []

  const required = quest.requirements?.requiredQuests ?? []
  const previous =
    quests.find((q) => q.nextQuest === quest.id) ?? required.map((id) => byId.get(id)).find(Boolean)
  if (previous) links.push({ quest: previous, rel: "prev" })

  links.push({ quest, rel: "self" })

  const seen = new Set<number>([quest.id, previous?.id].filter(Boolean) as number[])
  let cursor: QuestData | undefined = byId.get(quest.nextQuest)
  while (cursor && !seen.has(cursor.id)) {
    seen.add(cursor.id)
    links.push({ quest: cursor, rel: "next" })
    cursor = byId.get(cursor.nextQuest)
  }

  return links
}

/**
 * Every chain on the board, longest first — the conspiracy wall. A chain starts
 * at a quest nothing else leads into, and is only a chain if something follows.
 */
export function buildChains(quests: QuestData[]) {
  const byId = new Map(quests.map((q) => [q.id, q]))
  const isLinkedTo = new Set(quests.map((q) => q.nextQuest).filter((id) => byId.has(id)))

  const seen = new Set<number>()
  const chains: QuestData[][] = []

  for (const quest of quests) {
    if (isLinkedTo.has(quest.id) || seen.has(quest.id)) continue
    const line: QuestData[] = []
    let cursor: QuestData | undefined = quest
    while (cursor && !seen.has(cursor.id)) {
      seen.add(cursor.id)
      line.push(cursor)
      cursor = byId.get(cursor.nextQuest)
    }
    if (line.length > 1) chains.push(line)
  }

  const loose = quests.filter((quest) => !chains.some((line) => line.some((q) => q.id === quest.id)))
  return { chains: chains.sort((a, b) => b.length - a.length), loose }
}

/** Lowercase and strip accents, so «pokemon» finds «Pokémon». */
const fold = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/** Board search — name, log text, the NPC who gave it, the category. Case and accent insensitive. */
export function searchQuests(quests: QuestData[], term: string, npcs: NPC[]) {
  const needle = fold(term.trim())
  if (!needle) return quests
  return quests.filter((quest) => {
    const npc = npcForQuest(npcs, quest)
    return (
      fold(quest.name).includes(needle) ||
      fold(quest.logText ?? "").includes(needle) ||
      fold(npc?.name ?? "").includes(needle) ||
      fold(quest.category ?? "").includes(needle)
    )
  })
}

/** Where a quest is opened by id: El Tablón with the letter raised. */
export const questHref = (id: number) => `/smartrotom/misiones/tablon?quest=${id}`

/** The quest a `?quest=` value names: an integer that is exactly one quest's id, else null. */
export function resolveQuest(quests: QuestData[], rawId: string | null | undefined): QuestData | null {
  if (rawId == null || !/^\d+$/.test(rawId.trim())) return null
  const id = Number(rawId.trim())
  return quests.find((q) => q.id === id) ?? null
}

/** Where a quest has its own page. */
export const missionHref = (id: number) => `/smartrotom/misiones/mision/${id}`

/**
 * Where the map opens centred on a pin: a giver's `characterKey`, or a quest id (its giver's
 * pin). Callers link only when the giver has a location, so the map never opens on nothing.
 */
export const mapHref = (target: string | number) =>
  `/smartrotom/misiones/mapa?${typeof target === "number" ? `quest=${target}` : `npc=${encodeURIComponent(target)}`}`

/** Where a giver has their own page; `key` comes from `characterKey`. */
export const characterHref = (key: string) => `/smartrotom/misiones/personaje/${encodeURIComponent(key)}`

/**
 * A giver's identity in a URL: the entity uuid when the mod sent one, else
 * `d<dialogId>` (a giver the player never met has no uuid). Never a name, which
 * two NPCs can share.
 */
export function characterKey(source: Pick<NpcLocation, "uuid" | "dialogId"> | number): string {
  if (typeof source === "number") return `d${source}`
  return source.uuid ? source.uuid : `d${source.dialogId}`
}

/** A giver as the Archivo and the personaje page show them. */
export interface Character {
  key: string
  /** Null for a `d<dialogId>` giver no one has located yet. */
  name: string | null
  skin: string
  /** Every dialog this giver speaks, in data order. */
  lines: IDialogue[]
  locations: NpcLocation[]
}

/** The giver a key names, or null when no dialog carries it. Nothing is matched by name. */
export function resolveCharacter(rawKey: string | null | undefined, dialogs: IDialogue[]): Character | null {
  if (!rawKey) return null
  let key = rawKey
  try {
    key = decodeURIComponent(rawKey)
  } catch {
    /* a stray % — match the raw text, which will find nothing */
  }

  const byDialog = /^d(\d+)$/.exec(key)
  if (byDialog) {
    const dialog = dialogs.find((d) => d.id === Number(byDialog[1]))
    if (!dialog) return null
    const placed = dialog.npcLocations ?? []
    // Givers with an entity uuid have their own page; a `d<id>` key for them would be a nameless double.
    if (placed.length > 0 && placed.every((loc) => loc.uuid)) return null
    const locations = placed.filter((loc) => !loc.uuid)
    return {
      key,
      name: locations[0]?.name ?? null,
      skin: locations[0]?.skin ?? "",
      lines: [dialog],
      locations,
    }
  }

  const lines: IDialogue[] = []
  const locations: NpcLocation[] = []
  for (const dialog of dialogs) {
    const own = (dialog.npcLocations ?? []).filter((loc) => loc.uuid === key)
    if (own.length === 0) continue
    lines.push(dialog)
    locations.push(...own)
  }
  if (locations.length === 0) return null
  return { key, name: locations[0].name, skin: locations[0].skin, lines, locations }
}

/** The giver's spots in the world: the dialog the quest points at. */
export function giverLocations(dialogs: IDialogue[], quest: Pick<QuestData, "dialogId">): NpcLocation[] {
  return dialogs.find((d) => d.id === quest.dialogId)?.npcLocations ?? []
}

/** The giver's note: the quest's own dialog text, else the dialog that names the quest, else null. */
export function handNote(dialogs: IDialogue[], quest: Pick<QuestData, "id" | "dialogId">): string | null {
  const own = dialogs.find((d) => d.id === quest.dialogId)?.text
  if (own) return own
  return dialogs.find((d) => d.questId === quest.id)?.text || null
}

/**
 * The paper's rest angle on the cork — deterministic per quest, so a paper does
 * not jump every render. ±1.7°.
 */
export function tiltFor(id: number) {
  const seed = (id * 2654435761) % 2 ** 32
  return (((seed % 100) / 100) - 0.5) * 3.4
}

export const statusOf = normalizeStatus
export type { SealStatus }
