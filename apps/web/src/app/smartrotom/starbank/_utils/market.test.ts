import { describe, expect, it } from "vitest"
import { buildMarket, type MarketLine, type MarketOrder } from "./market"

const ME = "me-uuid"
const OTHER = "other-uuid"

const line = (over: Partial<MarketLine> & { id: number }): MarketLine => ({
  seller: { uuid: OTHER, username: "Misty" }, lineTotal: 1000, deliveryStatus: "pendiente", settleTxId: null, title: "Pikachu", ...over,
})
const order = (over: Partial<MarketOrder> & { id: number }): MarketOrder => ({
  code: `ORD-${over.id}`, buyer: { uuid: ME, username: "Luisca" }, total: 1050, status: "escrow", lines: [line({ id: over.id * 10 })], ...over,
})

describe("buildMarket", () => {
  it("returns an empty market without orders or a player", () => {
    expect(buildMarket(undefined, ME).items).toEqual([])
    expect(buildMarket([order({ id: 1 })], null).enDeposito).toBe(0)
  })

  it("splits compras from ventas by who the player is", () => {
    const sold = order({ id: 2, buyer: { uuid: OTHER, username: "Misty" }, lines: [line({ id: 20, seller: { uuid: ME, username: "Luisca" } })] })
    const m = buildMarket([order({ id: 1 }), sold], ME)
    expect(m.compras.map((o) => o.id)).toEqual([1])
    expect(m.ventas.map((o) => o.id)).toEqual([2])
  })

  it("sums En depósito over the buyer's escrow and transferido orders only", () => {
    const m = buildMarket([
      order({ id: 1, total: 1050, status: "escrow" }),
      order({ id: 2, total: 500, status: "transferido" }),
      order({ id: 3, total: 9999, status: "completado" }),
      order({ id: 4, total: 9999, status: "cancelado" }),
    ], ME)
    expect(m.enDeposito).toBe(1550)
    expect(m.enDepositoCount).toBe(2)
    expect(m.items.map((i) => i.state)).toEqual(["compraEsperando", "compraEntregado"])
  })

  it("sums Por cobrar over the seller's own unpaid lines on live orders", () => {
    const mine = (id: number, over: Partial<MarketLine>) => line({ id, seller: { uuid: ME, username: "Luisca" }, ...over })
    const buyer = { uuid: OTHER, username: "Misty" }
    const m = buildMarket([
      order({ id: 1, buyer, lines: [mine(10, { lineTotal: 700 }), line({ id: 11, lineTotal: 300 })] }),
      order({ id: 2, buyer, lines: [mine(20, { lineTotal: 400, settleTxId: 77 })] }), // already paid out
      order({ id: 3, buyer, status: "cancelado", lines: [mine(30, { lineTotal: 5000 })] }),
      order({ id: 4, buyer, status: "completado", lines: [mine(40, { lineTotal: 5000, settleTxId: 78 })] }),
      order({ id: 5, buyer, status: "transferido", lines: [mine(50, { lineTotal: 250, deliveryStatus: "transferido" })] }),
    ], ME)
    expect(m.porCobrar).toBe(950)
    expect(m.porCobrarCount).toBe(2)
    expect(m.items.map((i) => [i.orderId, i.state])).toEqual([[1, "ventaPorEntregar"], [5, "ventaEntregado"]])
    expect(m.items[0]).toMatchObject({ role: "venta", amount: 700, counterparty: "Misty", more: 0 })
  })

  it("titles an order by its first line and counts the rest", () => {
    const m = buildMarket([order({ id: 1, lines: [line({ id: 1, title: "Eevee" }), line({ id: 2 }), line({ id: 3 })] })], ME)
    expect(m.items[0]).toMatchObject({ title: "Eevee", more: 2, counterparty: "Misty" })
  })
})
