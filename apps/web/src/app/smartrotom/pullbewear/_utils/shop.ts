import { PB_SLOTS, type PbCollection, type PbGarment, type PbSlot } from "../_types"

const THIN = "\u202f"
const NBSP = "\u00a0"

/** "1 240 ₽" with a thin-space thousands separator. The same look as StarBank's amounts. */
export function fmtMoney(n: number): string {
  const v = Math.round(Number.isFinite(n) ? n : 0)
  const digits = String(Math.abs(v)).replace(/\B(?=(\d{3})+(?!\d))/g, THIN)
  return `${v < 0 ? "\u2212" : ""}${digits}${NBSP}₽`
}

/** Lowercase and accent-stripped, so «Capitán» is found by «capitan». */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()
}

export type SlotFilter = PbSlot | "todo"
export const ALL_COLLECTIONS = "todas"
/** The collection filter value that lists ended collections: the Archivo. */
export const ARCHIVE = "archivo"

/** An ended collection: its garments are no longer sold, only seen, tried on and kept. Never reissued. */
export function isArchived(collection: PbCollection | undefined): boolean {
  return collection?.saleState === "ended"
}

/** Whether something filed under `collection` shows under the `collectionId` filter: Archivo = ended only, all = everything still current. */
export function inCollectionScope(collectionId: string, itemCollectionId: string, collection: PbCollection | undefined): boolean {
  if (collectionId === ARCHIVE) return isArchived(collection)
  if (collectionId === ALL_COLLECTIONS) return !isArchived(collection)
  return itemCollectionId === collectionId
}

/** Whole days left on a collection's sale: live from `saleEnd` when the server gave it. */
export function daysLeft(collection: PbCollection, now: number = Date.now()): number | null {
  if (collection.saleState !== "on") return null
  if (collection.saleEnd) {
    const end = new Date(collection.saleEnd).getTime()
    if (!Number.isNaN(end)) return Math.max(0, Math.ceil((end - now) / 86_400_000))
  }
  return collection.daysLeft
}

/** Slot, collection and a free-text search over name, ref and collection name. */
export function filterGarments(
  garments: PbGarment[],
  collections: PbCollection[],
  slot: SlotFilter,
  collectionId: string,
  query: string,
): PbGarment[] {
  const names = new Map(collections.map((c) => [c.id, c.name]))
  const byId = new Map(collections.map((c) => [c.id, c]))
  const q = normalize(query)
  return garments.filter((g) => {
    if (slot !== "todo" && g.slot !== slot) return false
    if (!inCollectionScope(collectionId, g.collectionId, byId.get(g.collectionId))) return false
    if (!q) return true
    const hay = normalize(`${g.name} ${g.ref} ${names.get(g.collectionId) ?? ""}`)
    return hay.includes(q)
  })
}

/** Items grouped by slot in shop order; slots with nothing are still returned (empty). */
export function groupBySlot<T extends { slot: PbSlot }>(items: T[]): Array<{ slot: PbSlot; items: T[] }> {
  return PB_SLOTS.map((slot) => ({ slot, items: items.filter((i) => i.slot === slot) }))
}

/** Readable ink over a collection's accent: black on light accents, white on dark ones (WCAG luminance). */
export function accentInk(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return "#FFFFFF"
  const n = parseInt(m[1], 16)
  const lin = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const lum = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255)
  return lum > 0.4 ? "#111111" : "#FFFFFF"
}

/** Whether a collection sells right now. */
export function onSale(collection: PbCollection | undefined): boolean {
  return collection?.saleState === "on"
}
