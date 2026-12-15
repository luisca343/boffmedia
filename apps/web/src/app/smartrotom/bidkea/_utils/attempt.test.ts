import { describe, expect, it } from "vitest"
import { confirmTotal, giftSignature, isDefinitiveRefusal, lineSignature, parseAttempt, paySnapshot, subtractPaid, type Attempt } from "./attempt"

describe("isDefinitiveRefusal (RF-27: the key is dropped only when nothing was charged)", () => {
  it.each([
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
    "BIDKEA_FAILED",
    "BANK_IDEMPOTENCY_CONFLICT",
  ])("%s drops the key", (code) => {
    expect(isDefinitiveRefusal(409, code)).toBe(true)
  })

  it("a validation 400 drops the key", () => {
    expect(isDefinitiveRefusal(400, undefined)).toBe(true)
    expect(isDefinitiveRefusal(400, "VALIDATION_ERROR")).toBe(true)
  })

  it.each([
    ["no answer", 0, undefined],
    ["a server error", 500, undefined],
    ["a gateway timeout", 504, undefined],
    ["a charged or unknown outcome", 409, "BIDKEA_PENDING"],
    ["an expired session", 401, undefined],
    ["a forbidden answer", 403, "AUTH_FORBIDDEN"],
    ["any other 4xx", 429, undefined],
    ["an unknown 409", 409, "SOMETHING_NEW"],
  ] as const)("%s keeps the key", (_case, status, code) => {
    expect(isDefinitiveRefusal(status, code)).toBe(false)
  })
})

describe("signatures", () => {
  it("a basket's signature ignores line order", () => {
    expect(lineSignature([{ slug: "b", qty: 2 }, { slug: "a", qty: 1 }])).toBe(lineSignature([{ slug: "a", qty: 1 }, { slug: "b", qty: 2 }]))
    expect(lineSignature([{ slug: "a", qty: 1 }])).not.toBe(lineSignature([{ slug: "a", qty: 2 }]))
  })

  it("a gift's signature changes with the piece, the player (by uuid) or the note", () => {
    const nerea = "00000000-0000-4000-8000-000000000002"
    const base = giftSignature("piano", nerea, "")
    expect(giftSignature("piano", nerea, "")).toBe(base)
    expect(giftSignature("lamp", nerea, "")).not.toBe(base)
    expect(giftSignature("piano", "00000000-0000-4000-8000-000000000003", "")).not.toBe(base)
    expect(giftSignature("piano", nerea, "hola")).not.toBe(base)
  })
})

const attempt = (sig: string, expectedTotal: number, key = "k1"): Attempt => ({
  sig,
  body: { key, lines: [{ slug: "piano", qty: 1 }], expectedTotal },
})

describe("paySnapshot (W-M1: a tab pays only what storage still says)", () => {
  const lines = [
    { slug: "piano", qty: 1 },
    { slug: "lamp", qty: 2 },
  ]

  it("is the same for the same lines, in any order, and the same key", () => {
    expect(paySnapshot(lines, attempt("x", 1))).toBe(paySnapshot([...lines].reverse(), attempt("x", 1)))
  })

  it("differs once another tab paid (emptied) or changed the cesta", () => {
    expect(paySnapshot([], null)).not.toBe(paySnapshot(lines, null))
    expect(paySnapshot([{ slug: "piano", qty: 1 }], null)).not.toBe(paySnapshot(lines, null))
  })

  it("differs once another tab started, resolved or replaced the unconfirmed payment", () => {
    expect(paySnapshot(lines, attempt("x", 1))).not.toBe(paySnapshot(lines, null))
    expect(paySnapshot(lines, null)).not.toBe(paySnapshot(lines, attempt("x", 1)))
    expect(paySnapshot(lines, attempt("x", 1, "k1"))).not.toBe(paySnapshot(lines, attempt("x", 1, "k2")))
  })
})

describe("confirmTotal (W-M2: Pagar names the total a resent attempt carries)", () => {
  it("is null with nothing unconfirmed", () => {
    expect(confirmTotal(null, "piano:1", 300)).toBeNull()
  })

  it("is null for this basket at today's total: Pagar retries it as is", () => {
    expect(confirmTotal(attempt("piano:1", 300), "piano:1", 300)).toBeNull()
  })

  it("names the stored total for this basket once the live total moved", () => {
    expect(confirmTotal(attempt("piano:1", 300), "piano:1", 350)).toBe(300)
  })

  it("names the stored total of another basket", () => {
    expect(confirmTotal(attempt("lamp:2", 80), "piano:1", 300)).toBe(80)
  })
})

describe("parseAttempt", () => {
  const body = { key: "k", lines: [{ slug: "piano", qty: 1 }], expectedTotal: 300 }

  it("reads a stored attempt with its body", () => {
    expect(parseAttempt(JSON.stringify({ sig: "piano:1", body }))).toEqual({ sig: "piano:1", body })
    expect(parseAttempt(JSON.stringify({ sig: "s", body, label: "Piano" }))?.label).toBe("Piano")
  })

  it("ignores anything else", () => {
    expect(parseAttempt(null)).toBeNull()
    expect(parseAttempt("{not json")).toBeNull()
    // The older shape kept only the key; the server's Recogida load completes such an order if it was charged.
    expect(parseAttempt(JSON.stringify({ key: "k", sig: "piano:1", failures: 0 }))).toBeNull()
    expect(parseAttempt(JSON.stringify({ sig: "s", body: { key: "k", lines: [] } }))).toBeNull()
  })
})

describe("subtractPaid (an attempt confirmed late)", () => {
  it("empties the cesta when it held exactly what was paid", () => {
    expect(subtractPaid([{ slug: "piano", qty: 2 }], [{ slug: "piano", qty: 2 }])).toEqual([])
  })

  it("keeps what was added or raised after the payment", () => {
    expect(
      subtractPaid(
        [
          { slug: "piano", qty: 3 },
          { slug: "lamp", qty: 1 },
          { slug: "sofa", qty: 1 },
        ],
        [
          { slug: "piano", qty: 2 },
          { slug: "sofa", qty: 1 },
        ],
      ),
    ).toEqual([
      { slug: "piano", qty: 1 },
      { slug: "lamp", qty: 1 },
    ])
  })

  it("a line lowered after the payment leaves entirely", () => {
    expect(subtractPaid([{ slug: "piano", qty: 1 }], [{ slug: "piano", qty: 2 }])).toEqual([])
  })
})
