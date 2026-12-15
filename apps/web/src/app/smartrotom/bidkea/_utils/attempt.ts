import type { CheckoutBody } from "../_hooks/apiTypes"
import type { CestaLine } from "./cesta"

/**
 * A payment whose outcome is not known yet. It is kept (localStorage, one slot for the cesta and
 * one for a gift) until the server gives a definitive answer, and a retry resends `body` unchanged,
 * key included, so the server answers with the same order and never charges twice (RF-27, RF-71).
 */
export interface Attempt {
  /** What was being paid: the basket's lines, or the gift's piece, recipient and note. */
  sig: string
  /** The exact body sent. */
  body: CheckoutBody
  /** A gift's piece name, for «Tu regalo de … sigue sin confirmar». */
  label?: string
}

/** The basket a key was minted for: slugs and quantities, order-free. */
export function lineSignature(lines: readonly { slug: string; qty: number }[]): string {
  return [...lines]
    .map((line) => `${line.slug}:${line.qty}`)
    .sort()
    .join(",")
}

export function giftSignature(slug: string, to: string, note: string): string {
  return `${slug}|${to}|${note}`
}

/**
 * Answers after which nothing was charged and the key is spent, so the next attempt needs a new one:
 * the server refused before (or instead of) charging. Every other answer (no answer, 5xx,
 * BIDKEA_PENDING, 401, 403, any other 4xx) may hide a charge, so the key stays.
 */
const DEFINITIVE = new Set([
  "BIDKEA_SHORT_BALANCE",
  "BIDKEA_NO_ACCOUNT",
  "BIDKEA_PIECE_UNAVAILABLE",
  "BIDKEA_EDITION_SOLD_OUT",
  "BIDKEA_EDITION_CLOSED",
  "BIDKEA_EDITION_OWNED",
  "BIDKEA_PRICE_CHANGED",
  "BIDKEA_GIFT_INVALID",
  "BIDKEA_GIFT_UNKNOWN_PLAYER",
  "BIDKEA_GIFT_NO_ACCOUNT",
  // The key's order was cancelled by an earlier refusal.
  "BIDKEA_FAILED",
  // The key belongs to another purchase: this body was never charged under it.
  "BANK_IDEMPOTENCY_CONFLICT",
])

export function isDefinitiveRefusal(status: number, code: string | undefined): boolean {
  if (code && DEFINITIVE.has(code)) return true
  // A plain 400 is the validation pipe: refused before anything was written. The server's money
  // failures are 409s with a code.
  return status === 400
}

/** Parses a stored attempt; anything else (an older shape without its body included) is null. */
export function parseAttempt(raw: string | null): Attempt | null {
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Partial<Attempt> | null
    const body = parsed?.body
    if (
      !parsed ||
      typeof parsed.sig !== "string" ||
      !body ||
      typeof body.key !== "string" ||
      !Array.isArray(body.lines) ||
      typeof body.expectedTotal !== "number"
    )
      return null
    return { sig: parsed.sig, body, ...(typeof parsed.label === "string" ? { label: parsed.label } : {}) }
  } catch {
    return null
  }
}

/**
 * The cesta once a payment landed: each paid line's quantity comes off its cesta line, and a line
 * that reaches zero leaves. Lines added after the payment stay (an earlier attempt confirmed late).
 */
export function subtractPaid(lines: readonly CestaLine[], paid: readonly { slug: string; qty: number }[]): CestaLine[] {
  const taken = new Map<string, number>()
  for (const line of paid) taken.set(line.slug, (taken.get(line.slug) ?? 0) + line.qty)
  return lines.flatMap((line) => {
    const qty = line.qty - (taken.get(line.slug) ?? 0)
    return qty > 0 ? [{ slug: line.slug, qty }] : []
  })
}
