import type { GiftLine, PbLineStatus, PbQuote } from "../_types"

/** The server accepts 1..24 unique lines per checkout. */
export const MAX_LINES = 24

/**
 * The basket: garment ids and the `basketKey` that names this exact set of lines.
 *
 * The key is the checkout's idempotency handle, so the rule is strict: it is regenerated on ANY
 * change to the lines and kept across retries of the same lines. A retry with the same key and the
 * same lines returns the same ticket; the same key with different lines is a conflict.
 */
export interface Basket {
  /** Garments the player keeps. */
  lines: string[]
  /** Garments someone else will own. The same garment may be here and in `lines`. */
  gifts: GiftLine[]
  key: string
}

export type KeyMaker = () => string

/** No browser global is touched at import time; `crypto` is read only when a key is made. */
export const defaultKey: KeyMaker = () => globalThis.crypto.randomUUID()

export function emptyBasket(makeKey: KeyMaker = defaultKey): Basket {
  return { lines: [], gifts: [], key: makeKey() }
}

export function isFull(basket: Basket): boolean {
  return basket.lines.length + basket.gifts.length >= MAX_LINES
}

/** How many lines the Cesta shows. */
export function lineCount(basket: Basket): number {
  return basket.lines.length + basket.gifts.length
}

export function giftKey(garmentId: string, to: string): string {
  return `${garmentId}|${to}`
}

function sameGift(a: GiftLine, garmentId: string, to: string): boolean {
  return a.garmentId === garmentId && a.to === to
}

export function hasLine(basket: Basket, garmentId: string): boolean {
  return basket.lines.includes(garmentId)
}

/** Adds a line. A duplicate or a full basket returns the SAME basket (key untouched). */
export function addLine(basket: Basket, garmentId: string, makeKey: KeyMaker = defaultKey): Basket {
  if (hasLine(basket, garmentId) || isFull(basket)) return basket
  return { ...basket, lines: [...basket.lines, garmentId], key: makeKey() }
}

/** Removes a line. An unknown id returns the SAME basket (key untouched). */
export function removeLine(basket: Basket, garmentId: string, makeKey: KeyMaker = defaultKey): Basket {
  if (!hasLine(basket, garmentId)) return basket
  return { ...basket, lines: basket.lines.filter((id) => id !== garmentId), key: makeKey() }
}

/**
 * Adds a gift, or replaces `replacing` (the line being edited) with it. A gift for the same player
 * and garment as another line merges into it. The key changes: a note is part of what is sent.
 */
export function putGift(basket: Basket, gift: GiftLine, replacing?: GiftLine | null, makeKey: KeyMaker = defaultKey): Basket {
  const rest = basket.gifts.filter(
    (g) => !(replacing && sameGift(g, replacing.garmentId, replacing.to)) && !sameGift(g, gift.garmentId, gift.to),
  )
  const next: Basket = { ...basket, gifts: [...rest, gift] }
  if (!replacing && rest.length === basket.gifts.length && isFull(basket)) return basket
  return { ...next, key: makeKey() }
}

/** Removes a gift line. An unknown one returns the SAME basket. */
export function removeGift(basket: Basket, garmentId: string, to: string, makeKey: KeyMaker = defaultKey): Basket {
  if (!basket.gifts.some((g) => sameGift(g, garmentId, to))) return basket
  return { ...basket, gifts: basket.gifts.filter((g) => !sameGift(g, garmentId, to)), key: makeKey() }
}

/** The status of each line the server priced, by garment id. */
export function lineMarks(quote: PbQuote | undefined): Record<string, PbLineStatus> {
  const marks: Record<string, PbLineStatus> = {}
  for (const line of quote?.lines ?? []) if (!line.giftTo) marks[line.garmentId] = line.status
  return marks
}

/** The status of each gift line the server priced, by `giftKey`. */
export function giftMarks(quote: PbQuote | undefined): Record<string, PbLineStatus> {
  const marks: Record<string, PbLineStatus> = {}
  for (const line of quote?.lines ?? []) if (line.giftTo) marks[giftKey(line.garmentId, line.giftTo)] = line.status
  return marks
}

/**
 * Applies a quote: lines the player already owns leave the basket (and the key changes, since the
 * lines did). Ended and unknown lines stay so the sheet can say «Ya no se vende», but they are not
 * payable. Returns the ids removed so the caller can raise the toast.
 */
export function applyQuote(
  basket: Basket,
  quote: PbQuote | undefined,
  makeKey: KeyMaker = defaultKey,
): { basket: Basket; removedOwned: string[] } {
  const marks = lineMarks(quote)
  const removedOwned = basket.lines.filter((id) => marks[id] === "owned")
  if (removedOwned.length === 0) return { basket, removedOwned }
  return {
    basket: { ...basket, lines: basket.lines.filter((id) => marks[id] !== "owned"), key: makeKey() },
    removedOwned,
  }
}

/** The lines a checkout may carry: only those the server priced as `ok`. */
export function payableLines(basket: Basket, quote: PbQuote | undefined): string[] {
  const marks = lineMarks(quote)
  return basket.lines.filter((id) => marks[id] === "ok")
}

/** The gifts a checkout may carry: only those the server priced as `ok`. */
export function payableGifts(basket: Basket, quote: PbQuote | undefined): GiftLine[] {
  const marks = giftMarks(quote)
  return basket.gifts.filter((g) => marks[giftKey(g.garmentId, g.to)] === "ok")
}
