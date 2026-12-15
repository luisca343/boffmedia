import { describe, expect, it } from "vitest"
import { giftSignature, isDefinitiveRefusal, lineSignature, parseAttempt, subtractPaid } from "./attempt"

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

  it("a gift's signature changes with the piece, the player or the note", () => {
    const base = giftSignature("piano", "Nerea_22", "")
    expect(giftSignature("piano", "Nerea_22", "")).toBe(base)
    expect(giftSignature("lamp", "Nerea_22", "")).not.toBe(base)
    expect(giftSignature("piano", "Otro", "")).not.toBe(base)
    expect(giftSignature("piano", "Nerea_22", "hola")).not.toBe(base)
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
