import { describe, expect, it } from "vitest"
import type { WpListing } from "../_types/market.types"
import type { CartLine } from "../_stores/cartStore"
import { afterPay, cestaTotals, payableLines, resolveCesta } from "./cesta"

const listing = (over: Record<string, unknown> = {}): WpListing =>
  ({
    id: 1,
    kind: "mon",
    format: "fixed",
    status: "activo",
    price: 1000,
    seller: { uuid: "s1", username: "Ana" },
    mons: [],
    items: [],
    ...over,
  }) as unknown as WpListing

const line = (l: WpListing, qty = 1): CartLine => ({ key: String(l.id), listing: l, qty })

describe("resolveCesta", () => {
  it("keeps an active fixed listing payable at its live price", () => {
    const snap = listing({ price: 1000 })
    const [r] = resolveCesta([line(snap)], [listing({ price: 900 })])
    expect(r.available).toBe(true)
    expect(r.unit).toBe(900)
    expect(r.total).toBe(900)
  })

  it("marks vendido, reservado, pausado and cancelado lines unavailable", () => {
    const ids = [1, 2, 3, 4]
    const status = ["vendido", "reservado", "pausado", "cancelado"]
    const cart = ids.map((id) => line(listing({ id })))
    const live = ids.map((id, i) => listing({ id, status: status[i] }))
    const r = resolveCesta(cart, live)
    expect(r.map((x) => x.reason)).toEqual(["vendido", "vendido", "pausado", "cancelado"])
    expect(r.every((x) => !x.available)).toBe(true)
  })

  it("marks a line the server no longer returns as gone", () => {
    const [r] = resolveCesta([line(listing())], [])
    expect(r.reason).toBe("gone")
  })

  it("marks a listing that is no longer fixed-price as gone", () => {
    const [r] = resolveCesta([line(listing())], [listing({ format: "auction" })])
    expect(r.reason).toBe("gone")
  })

  it("clamps an item line to the live stock and prices by the unit", () => {
    const item = (qty: number) => listing({ kind: "item", price: 500, items: [{ qty, unitPrice: 500 }] })
    const [r] = resolveCesta([line(item(10), 6)], [item(4)])
    expect(r.qty).toBe(4)
    expect(r.total).toBe(2000)
    const [empty] = resolveCesta([line(item(10), 2)], [item(0)])
    expect(empty.reason).toBe("vendido")
  })

  it("keeps every line payable on its snapshot while the live read is pending", () => {
    const r = resolveCesta([line(listing())], undefined)
    expect(r[0].available).toBe(true)
  })
})

describe("cestaTotals / payableLines / afterPay", () => {
  const a = listing({ id: 1, price: 1000, seller: { uuid: "s1", username: "A" } })
  const b = listing({ id: 2, price: 2000, seller: { uuid: "s2", username: "B" } })
  const c = listing({ id: 3, price: 4000, seller: { uuid: "s1", username: "A" } })
  const cart = [line(a), line(b), line(c)]
  const resolved = resolveCesta(cart, [a, b, { ...c, status: "vendido" } as WpListing])

  it("charges only the available lines, with the server fee on top", () => {
    const t = cestaTotals(resolved, 0.025)
    expect(t).toMatchObject({ count: 2, sellers: 2, subtotal: 3000, fee: 75, total: 3075, gone: 1 })
  })

  it("sends only the available lines in the POST", () => {
    expect(payableLines(resolved)).toEqual([
      { listingId: 1, qty: 1 },
      { listingId: 2, qty: 1 },
    ])
  })

  it("leaves in the cart only the lines that were not paid", () => {
    expect(afterPay(cart, payableLines(resolved)).map((l) => l.key)).toEqual(["3"])
  })
})
