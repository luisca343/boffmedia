import type { ArcadeInventoryResponse } from "@boffmedia/shared"
import type { ResolvedBox } from "./inventory"
import { rarityFromWeight, type ItemRarity } from "./rarity"

/** The five tiers a box can give, as the canvas numbers them (1 Común .. 5 Legendario). */
export type RarityLevel = 1 | 2 | 3 | 4 | 5

export const RARITY_LEVEL: Record<ItemRarity, RarityLevel> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
}

export const levelOf = (rarity: string | null | undefined): RarityLevel =>
  RARITY_LEVEL[(rarity ?? "common") as ItemRarity] ?? 1

export interface BoxItemRow {
  id: string
  type?: string
  data?: string
  amount?: number
  rarity: ItemRarity
  level: RarityLevel
  /** Share of the box, 0-100: the item's weight over the box's total weight. */
  pct: number
  /** How many of it the player has ever got from arcade boxes, delivered or not. */
  foundCount: number
}

export interface RarityRow {
  rarity: ItemRarity
  level: RarityLevel
  /** Sum of the pct of its items. */
  pct: number
  /** Rarest first inside a row, so the long shots read first. */
  items: BoxItemRow[]
}

export interface BoxContents {
  /** The box these contents belong to, so a link can open the Álbum on it. */
  boxId: string
  /** Every item the box can give, rarest first. */
  items: BoxItemRow[]
  /** Legendario .. Común, only the tiers the box has. */
  rows: RarityRow[]
}

/**
 * What a box can give and what the player already got from it. The odds come from the
 * config (weight over the box's total); "found" is every inventory entry that came out of
 * an arcade box with that item id, summed, because the API merges non-consumables into
 * aggregated entries and one entry is not one roll.
 */
export function boxContents(box: ResolvedBox, inventory: ArcadeInventoryResponse | undefined): BoxContents {
  const found = new Map<string, number>()
  for (const entry of inventory?.items ?? []) {
    if (entry.sourceType !== "arcade") continue
    found.set(entry.itemId, (found.get(entry.itemId) ?? 0) + Math.max(0, entry.amount))
  }

  const total = box.items.reduce((sum, i) => sum + (i.weight || 0), 0)
  const items: BoxItemRow[] = box.items.map((i) => {
    const rarity = (i.rarity ?? rarityFromWeight(i.weight)) as ItemRarity
    return {
      id: i.id,
      type: i.type,
      data: i.data,
      amount: i.amount,
      rarity,
      level: levelOf(rarity),
      pct: total > 0 ? ((i.weight || 0) / total) * 100 : 0,
      foundCount: found.get(i.id) ?? 0,
    }
  })
  // Rarest first; inside a tier the least likely first.
  items.sort((a, b) => b.level - a.level || a.pct - b.pct)

  const rows: RarityRow[] = []
  for (const item of items) {
    const row = rows.find((r) => r.level === item.level)
    if (row) {
      row.items.push(item)
      row.pct += item.pct
    } else {
      rows.push({ rarity: item.rarity, level: item.level, pct: item.pct, items: [item] })
    }
  }
  return { boxId: box.id, items, rows }
}

export interface BoxProgress {
  boxId: string
  /** Distinct items of the box the player has ever got. */
  found: number
  /** Items the box can give. */
  total: number
}

export interface AlbumProgress {
  boxes: BoxProgress[]
  found: number
  total: number
}

/**
 * How much of the Álbum is filled, per box and overall. Built on boxContents, so only items a
 * box can give count: the daily prize Pokémon is never in a box and never in the total.
 */
export function albumProgress(boxes: ResolvedBox[], inventory: ArcadeInventoryResponse | undefined): AlbumProgress {
  const perBox = boxes.map((box): BoxProgress => {
    const { items } = boxContents(box, inventory)
    return { boxId: box.id, found: items.filter((i) => i.foundCount > 0).length, total: items.length }
  })
  return {
    boxes: perBox,
    found: perBox.reduce((sum, b) => sum + b.found, 0),
    total: perBox.reduce((sum, b) => sum + b.total, 0),
  }
}

/** Percent figures read as «3,2 %» below ten and «45 %» above, as the canvas writes them. */
export const pctFormat = (
  pct: number,
): { style: "percent"; minimumFractionDigits: number; maximumFractionDigits: number } => ({
  style: "percent",
  minimumFractionDigits: pct < 10 ? 1 : 0,
  maximumFractionDigits: pct < 10 ? 1 : 0,
})
