import type { PbCatalogue, PbCollection, PbGarment, PbSet } from "../_types"
import { ALL_COLLECTIONS, inCollectionScope, normalize, onSale } from "./shop"

/** The catalogue's sets, tolerating a server that does not send them yet. */
export function setsOf(catalogue: Pick<PbCatalogue, "sets"> | undefined): PbSet[] {
  return catalogue?.sets ?? []
}

/** The set a garment belongs to, if any (a garment is in at most one set). */
export function setOfGarment(sets: readonly PbSet[], garmentId: string): PbSet | undefined {
  return sets.find((s) => s.items.some((i) => i.garmentId === garmentId))
}

/** The set's pieces the player does not own, in set order. */
export function missingIds(set: PbSet, owned: ReadonlySet<string>): string[] {
  return set.items.map((i) => i.garmentId).filter((id) => !owned.has(id))
}

/**
 * What the missing pieces cost when bought together: the shares of the set price. The server's quote
 * is the truth; this only previews the same rule (every other piece is already owned or goes in the
 * basket with it), so a card can show the price before anything is quoted.
 */
export function missingPrice(set: PbSet, owned: ReadonlySet<string>): number {
  return set.items.filter((i) => !owned.has(i.garmentId)).reduce((sum, i) => sum + i.share, 0)
}

/** The same pieces at their list prices, so the card can show what the set saves. */
export function missingListPrice(set: PbSet, owned: ReadonlySet<string>, garments: ReadonlyMap<string, PbGarment>): number {
  return set.items.filter((i) => !owned.has(i.garmentId)).reduce((sum, i) => sum + (garments.get(i.garmentId)?.price ?? 0), 0)
}

/** Whether every piece of the set is owned. A set with no pieces is never «complete». */
export function isComplete(set: PbSet, owned: ReadonlySet<string>): boolean {
  return set.items.length > 0 && set.items.every((i) => owned.has(i.garmentId))
}

/** Whether the set can be bought now: its collection is on sale and something is missing. */
export function isBuyable(set: PbSet, collection: PbCollection | undefined, owned: ReadonlySet<string>): boolean {
  return onSale(collection) && !isComplete(set, owned)
}

/** Collection and free-text search over the set's name, ref and collection name. */
export function filterSets(sets: PbSet[], collections: PbCollection[], collectionId: string, all: string, query: string): PbSet[] {
  const names = new Map(collections.map((c) => [c.id, c.name]))
  const byId = new Map(collections.map((c) => [c.id, c]))
  const q = normalize(query)
  return sets.filter((s) => {
    if (!inCollectionScope(collectionId === all ? ALL_COLLECTIONS : collectionId, s.collectionId, byId.get(s.collectionId))) return false
    if (!q) return true
    return normalize(`${s.name} ${s.ref} ${names.get(s.collectionId) ?? ""}`).includes(q)
  })
}

/**
 * Prices worn pieces the way the server's quote will: a piece costs its share when buying it
 * completes its set (every other piece owned or also in the list) and the set's collection is on
 * sale; otherwise its list price.
 */
export function priceMissing(
  ids: readonly string[],
  owned: ReadonlySet<string>,
  catalogue: Pick<PbCatalogue, "collections" | "garments" | "sets">,
): number {
  const garments = new Map(catalogue.garments.map((g) => [g.id, g]))
  const sets = setsOf(catalogue)
  const sale = new Map(catalogue.collections.map((c) => [c.id, onSale(c)]))
  let total = 0
  for (const id of ids) {
    const set = setOfGarment(sets, id)
    const complete = set && sale.get(set.collectionId) === true && set.items.every((i) => owned.has(i.garmentId) || ids.includes(i.garmentId))
    total += complete ? (set.items.find((i) => i.garmentId === id)?.share ?? 0) : (garments.get(id)?.price ?? 0)
  }
  return total
}
