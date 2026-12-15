import type {
  ArcadeInventoryItem,
  ArcadeInventoryResponse,
  LootboxBoxConfig,
  LootboxConfigEntity,
} from "@boffmedia/shared"
import { rarityFromWeight } from "./rarity"

/** How many of this row are still unspent. `used` is an int count, not a flag. */
export const remaining = (item: ArcadeInventoryItem): number => item.amount - (item.used || 0)

/**
 * Owned boxes, keyed by box id.
 *
 * Derived from the box ids the config itself declares — NOT from a hardcoded
 * name map. A hand-written map drifts from the API's ids (`battle-box` vs
 * `battle_box`), and a box the player owns then never shows up as owned.
 */
export function ownedBoxes(
  inventory: ArcadeInventoryResponse | undefined,
  boxes: LootboxBoxConfig[],
): Record<string, number> {
  const ids = new Set(boxes.map((b) => b.id))
  const owned: Record<string, number> = {}
  for (const item of inventory?.items ?? []) {
    if (!ids.has(item.itemId)) continue
    owned[item.itemId] = (owned[item.itemId] ?? 0) + Math.max(0, remaining(item))
  }
  return owned
}

export const totalBoxesOwned = (owned: Record<string, number>): number =>
  Object.values(owned).reduce((sum, n) => sum + n, 0)

/** Chests are physical containers: they cannot be posted back into the game. */
export const isDeliverable = (item: { itemId: string }): boolean => !item.itemId.toLowerCase().includes("chest")

/**
 * One line of Objetos: every inventory row of the same item summed. The API merges rows
 * too, but only by item + used + source, so one item can still arrive as several rows;
 * delivery spends rows, so a stack keeps the id of every row that still has something left.
 */
export interface ObjetoStack {
  /** Stable key: the item id, plus the Pokémon data for a Pokémon (two forms are two stacks). */
  key: string
  itemId: string
  itemType: string
  itemData: string
  rarity: string
  /** Everything ever got, delivered or not. */
  total: number
  /** Units still to deliver. */
  remaining: number
  /** The id of every underlying row with something left: what `darCaja` needs. */
  deliverIds: number[]
  /** False for chests; those can be listed but never marked. */
  deliverable: boolean
}

/**
 * Every inventory row an aggregated entry stands for. The API sends numbers, but the
 * generated model types `originalIds` as strings, so each is coerced; an entry without
 * the field stands for itself.
 */
const rowIdsOf = (entry: ArcadeInventoryItem): number[] => {
  const ids = (entry.originalIds ?? []).map(Number).filter(Number.isFinite)
  return ids.length ? ids : [entry.id]
}

const RARITY_RANK: Record<string, number> = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 }

/**
 * The Objetos list: owned items, boxes left out (they live on Cajas), rows summed by item
 * (Pokémon by item and data), the rarest first, then by name. A fully delivered stack stays
 * listed with `remaining: 0`. `deliverIds` reads the API's `originalIds` and falls back to
 * the row's own id, so a merged row delivers every row it stands for, not just the first.
 */
export function objetosStacks(
  inventory: ArcadeInventoryResponse | undefined,
  boxes: LootboxBoxConfig[],
  nameOf: (stack: Pick<ObjetoStack, "itemId" | "itemType">) => string = (s) => s.itemId,
): ObjetoStack[] {
  const boxIds = new Set(boxes.map((b) => b.id))
  const stacks = new Map<string, ObjetoStack>()
  for (const entry of inventory?.items ?? []) {
    if (boxIds.has(entry.itemId)) continue
    const itemData = entry.itemData ?? ""
    const key = entry.itemType === "pokemon" ? `${entry.itemId}\u0000${itemData}` : entry.itemId
    let stack = stacks.get(key)
    if (!stack) {
      stack = {
        key,
        itemId: entry.itemId,
        itemType: entry.itemType,
        itemData,
        rarity: entry.rarity,
        total: 0,
        remaining: 0,
        deliverIds: [],
        deliverable: isDeliverable(entry),
      }
      stacks.set(key, stack)
    }
    stack.total += Math.max(0, entry.amount)
    const left = Math.max(0, remaining(entry))
    if (left > 0) {
      stack.remaining += left
      for (const id of rowIdsOf(entry)) {
        if (!stack.deliverIds.includes(id)) stack.deliverIds.push(id)
      }
    }
  }
  return [...stacks.values()].sort(
    (a, b) => (RARITY_RANK[b.rarity] ?? 0) - (RARITY_RANK[a.rarity] ?? 0) || nameOf(a).localeCompare(nameOf(b)),
  )
}

/** Every row id of every marked stack, once each: the single list `darCaja` receives. */
export const deliveryIds = (stacks: Pick<ObjetoStack, "deliverIds">[]): number[] => [
  ...new Set(stacks.flatMap((stack) => stack.deliverIds)),
]

/**
 * The drop table with each item's rarity and real odds resolved. The API sends
 * only `weight`; probability is the weight over the box's total, and the rarity
 * is which band the weight falls in.
 */
export interface ResolvedBox extends LootboxBoxConfig {
  odds: { rarity: string; pct: number }[]
}

export function resolveBoxes(config: LootboxConfigEntity | undefined): ResolvedBox[] {
  const boxes = config?.lootboxConfig?.boxes ?? []
  return boxes.map((box) => {
    const items = box.items ?? []
    const total = items.reduce((sum, i) => sum + (i.weight || 0), 0)
    const byRarity = new Map<string, number>()
    for (const item of items) {
      const rarity = item.rarity ?? rarityFromWeight(item.weight)
      byRarity.set(rarity, (byRarity.get(rarity) ?? 0) + (item.weight || 0))
    }
    return {
      ...box,
      items: items.map((i) => ({ ...i, rarity: i.rarity ?? rarityFromWeight(i.weight) })),
      odds: [...byRarity.entries()]
        .map(([rarity, weight]) => ({ rarity, pct: total > 0 ? (weight / total) * 100 : 0 }))
        .sort((a, b) => b.pct - a.pct),
    }
  })
}

/**
 * The box the machine shows: the one the player picked (kept even when it is now empty, so
 * a run's result and «Abrir otra» stay on the box that was opened), else the first box with
 * stock, else the first box.
 */
export function pickBox<T extends { id: string }>(
  boxes: T[],
  pickedId: string | null,
  owned: Record<string, number>,
): T | undefined {
  return boxes.find((b) => b.id === pickedId) ?? boxes.find((b) => (owned[b.id] ?? 0) > 0) ?? boxes[0]
}

/** The box themes the config ships (`blue`/`green`/`red`) mapped onto arcade neons. */
export const BOX_ACCENT: Record<string, "cyan" | "lime" | "magenta" | "violet" | "amber"> = {
  blue: "cyan",
  green: "lime",
  red: "magenta",
  purple: "violet",
  gold: "amber",
  default: "violet",
}

export const boxAccent = (theme: string | undefined) => BOX_ACCENT[theme ?? "default"] ?? "violet"
