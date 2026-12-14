import { describe, expect, it } from "vitest"
import type { GiftLine, PbQuote } from "../_types"
import { MAX_LINES, addLine, applyQuote, emptyBasket, giftKey, payableGifts, payableLines, putGift, removeGift, removeLine } from "./basket"

function counter() {
  let n = 0
  return () => `key-${++n}`
}

const quote = (lines: PbQuote["lines"]): PbQuote => ({ lines, total: 0, balance: 0 })
const line = (garmentId: string, status: PbQuote["lines"][number]["status"]) => ({ garmentId, status, price: 1, listPrice: 1 })

describe("basket", () => {
  it("dedupes and keeps the key when nothing changed", () => {
    const mk = counter()
    const b = addLine(emptyBasket(mk), "a", mk)
    const again = addLine(b, "a", mk)
    expect(again).toBe(b)
    expect(again.lines).toEqual(["a"])
  })

  it("caps at 24 lines and returns the same basket past the cap", () => {
    const mk = counter()
    let b = emptyBasket(mk)
    for (let i = 0; i < MAX_LINES + 3; i++) b = addLine(b, `g${i}`, mk)
    expect(b.lines).toHaveLength(MAX_LINES)
    expect(addLine(b, "extra", mk)).toBe(b)
  })

  it("regenerates the key on any line change, not on a no-op", () => {
    const mk = counter()
    const b0 = emptyBasket(mk)
    const b1 = addLine(b0, "a", mk)
    expect(b1.key).not.toBe(b0.key)
    const b2 = removeLine(b1, "a", mk)
    expect(b2.key).not.toBe(b1.key)
    expect(removeLine(b2, "zzz", mk)).toBe(b2)
  })

  it("keeps the key across a retry of the same lines (same object)", () => {
    const mk = counter()
    const b = addLine(emptyBasket(mk), "a", mk)
    const retry = { ...b }
    expect(retry.key).toBe(b.key)
    expect(retry.lines).toEqual(b.lines)
  })

  it("drops owned lines from a quote and changes the key; ended lines stay unpayable", () => {
    const mk = counter()
    let b = emptyBasket(mk)
    for (const id of ["a", "b", "c"]) b = addLine(b, id, mk)
    const q = quote([line("a", "ok"), line("b", "owned"), line("c", "ended")])
    const res = applyQuote(b, q, mk)
    expect(res.removedOwned).toEqual(["b"])
    expect(res.basket.lines).toEqual(["a", "c"])
    expect(res.basket.key).not.toBe(b.key)
    expect(payableLines(res.basket, q)).toEqual(["a"])
  })

  it("leaves the basket and key alone when nothing is owned", () => {
    const mk = counter()
    const b = addLine(emptyBasket(mk), "a", mk)
    const res = applyQuote(b, quote([line("a", "ok")]), mk)
    expect(res.basket).toBe(b)
  })

  describe("gifts", () => {
    const gift = (garmentId: string, to = "u1", note = ""): GiftLine => ({ garmentId, to, name: "Kaede", note })

    it("adds a gift beside the same garment kept for oneself, and changes the key", () => {
      const mk = counter()
      let b = addLine(emptyBasket(mk), "a", mk)
      const key = b.key
      b = putGift(b, gift("a"), null, mk)
      expect(b.lines).toEqual(["a"])
      expect(b.gifts).toHaveLength(1)
      expect(b.key).not.toBe(key)
    })

    it("replaces the edited gift and merges a second gift for the same player", () => {
      const mk = counter()
      let b = putGift(emptyBasket(mk), gift("a", "u1", "uno"), null, mk)
      b = putGift(b, gift("a", "u2", "dos"), gift("a", "u1", "uno"), mk)
      expect(b.gifts.map((g) => g.to)).toEqual(["u2"])
      b = putGift(b, gift("a", "u2", "tres"), null, mk)
      expect(b.gifts).toHaveLength(1)
      expect(b.gifts[0].note).toBe("tres")
    })

    it("counts gifts against the cap", () => {
      const mk = counter()
      let b = emptyBasket(mk)
      for (let i = 0; i < MAX_LINES; i++) b = addLine(b, `g${i}`, mk)
      expect(putGift(b, gift("x"), null, mk)).toBe(b)
    })

    it("removes a gift; an unknown one is the same basket", () => {
      const mk = counter()
      const b = putGift(emptyBasket(mk), gift("a"), null, mk)
      expect(removeGift(b, "zzz", "u1", mk)).toBe(b)
      expect(removeGift(b, "a", "u1", mk).gifts).toEqual([])
    })

    it("marks gift lines apart from the lines kept, and pays only the ok ones", () => {
      const mk = counter()
      let b = addLine(emptyBasket(mk), "a", mk)
      b = putGift(b, gift("a", "u1"), null, mk)
      b = putGift(b, gift("b", "u1"), null, mk)
      const q = quote([
        line("a", "ok"),
        { ...line("a", "owned"), giftTo: "u1" },
        { ...line("b", "invalid"), giftTo: "u1" },
      ])
      expect(payableLines(b, q)).toEqual(["a"])
      expect(payableGifts(b, q)).toEqual([])
      expect(applyQuote(b, q, mk).basket).toBe(b)
      expect(giftKey("a", "u1")).toBe("a|u1")
    })
  })
})
