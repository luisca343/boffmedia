/** One line is at most this many pieces; the server refuses more (RF-17). */
export const MAX_QTY = 99

/** What the browser stores: slug and quantity only. Prices are always read live from the catalogue. */
export interface CestaLine {
  slug: string
  qty: number
}

/** The fields the basket reads from a catalogue piece. */
export interface PricedPiece {
  slug: string
  price: number
}

const clampQty = (qty: number): number => {
  const whole = Math.floor(Number.isFinite(qty) ? qty : 1)
  return Math.min(MAX_QTY, Math.max(1, whole))
}

/**
 * Slugs of numbered pieces (Ediciones): one per player, so their line is always quantity 1 and
 * adding one again changes nothing (RF-61).
 */
export type NumberedSlugs = ReadonlySet<string>
const NONE: NumberedSlugs = new Set()

/** Adds `qty` of a piece. An existing line absorbs it (merge) and the line caps at 99; a numbered piece stays at 1. */
export function addToCesta(lines: readonly CestaLine[], slug: string, qty = 1, numbered: NumberedSlugs = NONE): CestaLine[] {
  const single = numbered.has(slug)
  const add = single ? 1 : clampQty(qty)
  if (lines.some((line) => line.slug === slug)) {
    if (single) return [...lines]
    return lines.map((line) => (line.slug === slug ? { slug, qty: Math.min(MAX_QTY, line.qty + add) } : line))
  }
  return [...lines, { slug, qty: add }]
}

/** Sets a line to an exact quantity (1..99). Zero or less removes it; an unknown slug changes nothing. */
export function setCestaQty(lines: readonly CestaLine[], slug: string, qty: number, numbered: NumberedSlugs = NONE): CestaLine[] {
  if (!lines.some((line) => line.slug === slug)) return [...lines]
  if (qty <= 0) return removeFromCesta(lines, slug)
  const next = numbered.has(slug) ? 1 : clampQty(qty)
  return lines.map((line) => (line.slug === slug ? { slug, qty: next } : line))
}

export function removeFromCesta(lines: readonly CestaLine[], slug: string): CestaLine[] {
  return lines.filter((line) => line.slug !== slug)
}

/** Total pieces, for the count on the Cesta icon. */
export function cestaCount(lines: readonly CestaLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0)
}

export function indexBySlug<T extends PricedPiece>(catalogue: readonly T[]): Map<string, T> {
  return new Map(catalogue.map((piece) => [piece.slug, piece]))
}

/**
 * Checks stored lines against the live catalogue: pieces that are gone leave the basket (their slugs
 * come back in `dropped`, for the toast), quantities are clamped (numbered pieces to 1), duplicate
 * slugs are merged. Returns the SAME array when nothing changed, so a caller can skip a state update.
 */
export function revalidateCesta<T extends PricedPiece>(
  lines: readonly CestaLine[],
  catalogue: readonly T[],
  numbered: NumberedSlugs = NONE,
): { lines: CestaLine[]; dropped: string[] } {
  const live = indexBySlug(catalogue)
  const dropped: string[] = []
  let next: CestaLine[] = []
  for (const line of lines) {
    if (!live.has(line.slug)) dropped.push(line.slug)
    else next = addToCesta(next, line.slug, line.qty, numbered)
  }
  const same = next.length === lines.length && next.every((line, i) => line.slug === lines[i].slug && line.qty === lines[i].qty)
  return { lines: same ? (lines as CestaLine[]) : next, dropped }
}

/** The basket total at today's prices. A line whose piece is missing counts as zero. */
export function cestaTotal<T extends PricedPiece>(lines: readonly CestaLine[], catalogue: readonly T[]): number {
  const live = indexBySlug(catalogue)
  return lines.reduce((sum, line) => sum + (live.get(line.slug)?.price ?? 0) * line.qty, 0)
}

/** True when a known balance covers the total. An unknown balance (null) is never affordable. */
export function isAffordable(total: number, balance: number | null | undefined): boolean {
  return typeof balance === "number" && total > 0 && balance >= total
}

/** «Te quedará»: the balance after paying, or null when the balance is unknown or short. */
export function remainingAfter(total: number, balance: number | null | undefined): number | null {
  return typeof balance === "number" && balance >= total ? balance - total : null
}

/** «Te faltan»: how much short the balance is, or 0 when it covers the total (null when unknown). */
export function shortBy(total: number, balance: number | null | undefined): number | null {
  return typeof balance === "number" ? Math.max(0, total - balance) : null
}

/** One piece to add with others (an ambiente's rows): its name names it when it cannot be added. */
export interface AddManyItem {
  slug: string
  qty: number
  name: string
}

/**
 * Adds several pieces in one step (RF-52): each with its quantity, merged into existing lines.
 * Pieces the live catalogue no longer lists are skipped and their names returned for the note.
 */
export function addManyToCesta<T extends PricedPiece>(
  lines: readonly CestaLine[],
  items: readonly AddManyItem[],
  catalogue: readonly T[],
  numbered: NumberedSlugs = NONE,
): { lines: CestaLine[]; skipped: string[] } {
  const live = indexBySlug(catalogue)
  const skipped: string[] = []
  let next = [...lines]
  for (const item of items) {
    if (!live.has(item.slug)) skipped.push(item.name)
    else next = addToCesta(next, item.slug, item.qty, numbered)
  }
  return { lines: next, skipped }
}
