/** Pure shaping for the Mina panels (Historial, Drops, Reclamar). No React, no i18n. */

export interface HistoryRow {
  /** The game id. */
  id: number
  /** Null when the round banked nothing (left join). */
  itemId: string | null
  itemName: string | null
  value: number | null
  date: string | Date
}

export interface RoundFind {
  itemId: string
  name: string
  value: number
}

export interface HistoryRound {
  gameId: number
  date: string | Date
  /** Sum of the finds' values. */
  points: number
  finds: RoundFind[]
}

/** The history endpoint answers an object keyed by game id; each value is that game's rows. */
export type HistoryInput = Record<string, readonly unknown[]> | null | undefined

/** Rounds newest first. Rows without an item are dropped; a round with no finds stays (it was played). */
export function groupRounds(history: HistoryInput): HistoryRound[] {
  const rounds: HistoryRound[] = []
  for (const [key, rows] of Object.entries(history ?? {})) {
    const list = rows as HistoryRow[]
    if (list.length === 0) continue
    const finds: RoundFind[] = []
    for (const row of list) {
      if (row.itemId == null) continue
      finds.push({ itemId: row.itemId, name: row.itemName ?? row.itemId, value: row.value ?? 0 })
    }
    rounds.push({
      gameId: Number(list[0].id ?? key),
      date: list[0].date,
      points: finds.reduce((sum, f) => sum + f.value, 0),
      finds,
    })
  }
  return rounds.sort((a, b) => b.gameId - a.gameId)
}

/** Rounds shown per page of the Historial; the request asks for one more to know whether there is a next page. */
export const HISTORY_PAGE_SIZE = 10

export interface RoundsPage {
  /** At most `limit` rounds, newest first. */
  rounds: HistoryRound[]
  /** The page held more than `limit` rounds. */
  hasMore: boolean
  /** Cursor for the next page: the id of the last round shown. Null when the page is empty. */
  nextBefore: number | null
}

/** One fetched page, cut to `limit` rounds. The extra round only proves there is more. */
export function pageRounds(page: HistoryInput, limit: number): RoundsPage {
  const all = groupRounds(page)
  const rounds = all.slice(0, limit)
  return { rounds, hasMore: all.length > limit, nextBefore: rounds.length > 0 ? rounds[rounds.length - 1].gameId : null }
}

/** Every page's shown rounds in order, without a round listed twice (a refetch can shift the cursor). */
export function mergePages(pages: readonly HistoryInput[], limit: number): HistoryRound[] {
  const seen = new Set<number>()
  const merged: HistoryRound[] = []
  for (const page of pages) {
    for (const round of pageRounds(page, limit).rounds) {
      if (seen.has(round.gameId)) continue
      seen.add(round.gameId)
      merged.push(round)
    }
  }
  return merged
}

/** How many times each itemId has been found across every round. */
export function foundCounts(history: HistoryInput): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const rows of Object.values(history ?? {})) {
    for (const row of rows as HistoryRow[]) {
      if (row.itemId == null) continue
      counts[row.itemId] = (counts[row.itemId] ?? 0) + 1
    }
  }
  return counts
}

// ───────────────────────── Reclamar ─────────────────────────

export interface RewardLike {
  id: number
  itemId: string
  name: string
  type: string
  value: number
}

export interface UnclaimedLike {
  itemId: string
  type: string
  amount?: number
}

export interface ClaimLine {
  itemId: string
  name: string
  type: string
  value: number
  qty: number
}

export interface ClaimList {
  lines: ClaimLine[]
  /** Distinct items. */
  distinct: number
  /** Sum of every quantity. */
  total: number
  /** Boxes the claim arrives in: 27 slots each, one per distinct item. */
  boxes: number
}

const BOX_SLOTS = 27

/** Unclaimed rows joined to the reward table, grouped by item, sorted by type then reward order. */
export function claimList(unclaimed: readonly UnclaimedLike[] | null | undefined, rewards: readonly RewardLike[] | null | undefined): ClaimList {
  const table = rewards ?? []
  const typeOrder: string[] = []
  const rewardIndex = new Map<string, number>()
  table.forEach((r, i) => {
    if (!typeOrder.includes(r.type)) typeOrder.push(r.type)
    if (!rewardIndex.has(r.itemId)) rewardIndex.set(r.itemId, i)
  })

  const grouped = new Map<string, ClaimLine>()
  for (const u of unclaimed ?? []) {
    const qty = u.amount ?? 1
    const have = grouped.get(u.itemId)
    if (have) {
      have.qty += qty
      continue
    }
    const r = table[rewardIndex.get(u.itemId) ?? -1]
    grouped.set(u.itemId, {
      itemId: u.itemId,
      name: r?.name ?? u.itemId.split(":").pop() ?? u.itemId,
      type: r?.type ?? u.type,
      value: r?.value ?? 0,
      qty,
    })
  }

  const rank = (l: ClaimLine) => {
    const t = typeOrder.indexOf(l.type)
    return [t === -1 ? typeOrder.length : t, rewardIndex.get(l.itemId) ?? Number.MAX_SAFE_INTEGER]
  }
  const lines = [...grouped.values()].sort((a, b) => {
    const ra = rank(a)
    const rb = rank(b)
    return ra[0] - rb[0] || ra[1] - rb[1]
  })
  return {
    lines,
    distinct: lines.length,
    total: lines.reduce((sum, l) => sum + l.qty, 0),
    boxes: Math.ceil(lines.length / BOX_SLOTS),
  }
}

// ───────────────────────── Drops ─────────────────────────

export interface DropsView<T extends RewardLike> {
  /** Reward types in table order, with how many rewards each holds. */
  types: { type: string; count: number }[]
  /** The rewards the chip lets through, in table order. */
  listed: T[]
  /** The selected reward id when it is still listed, else the first listed one; null when nothing is listed. */
  selectedId: number | null
}

/** `chip` is a reward type, or null for every type. */
export function dropsView<T extends RewardLike>(rewards: readonly T[] | null | undefined, chip: string | null, selected: number | null): DropsView<T> {
  const table = rewards ?? []
  const types: { type: string; count: number }[] = []
  for (const r of table) {
    const t = types.find((x) => x.type === r.type)
    if (t) t.count += 1
    else types.push({ type: r.type, count: 1 })
  }
  const listed = chip == null ? [...table] : table.filter((r) => r.type === chip)
  const selectedId = selected != null && listed.some((r) => r.id === selected) ? selected : (listed[0]?.id ?? null)
  return { types, listed, selectedId }
}
