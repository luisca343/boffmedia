import { describe, expect, it } from "vitest"
import type { WpIncident, WpOrder, WpOrderStatus, WpSeller } from "../_types/market.types"
import { dealFromOrder, dealRef, groupDeals, parseDealRef, reviewableSellers } from "./deals"

const person = (uuid: string, username: string): WpSeller => ({
  uuid,
  username,
  rating: null,
  reviews: 0,
  sales: 0,
})

const BUYER = person("buyer-uuid", "Compradora")
const SELLER = person("seller-uuid", "Vendedor")

const incident = (over: Partial<WpIncident> = {}): WpIncident => ({
  reason: "no_recibido",
  text: "No me ha llegado nada al PC",
  openedBy: BUYER.uuid,
  openedAt: "2026-12-14T10:00:00Z",
  resolution: null,
  resolvedBy: null,
  resolvedAt: null,
  ...over,
})

function order(
  status: WpOrderStatus,
  over: Partial<WpOrder> = {},
): WpOrder {
  return {
    id: 7,
    code: "ORD-000007",
    status,
    subtotal: 10_000,
    fee: 250,
    total: 10_250,
    createdAt: "2026-12-14T09:00:00Z",
    buyer: BUYER,
    incident: null,
    reviewedSellers: [],
    lines: [
      {
        id: 1,
        listingId: 3,
        kind: "mon",
        title: "Garchomp",
        qty: 1,
        unitPrice: 10_000,
        lineTotal: 10_000,
        deliveryStatus: "pendiente",
        seller: SELLER,
        mons: [],
        items: [],
      },
    ],
    ...over,
  }
}

describe("dealFromOrder: buyer", () => {
  const as = (status: WpOrderStatus, o: Partial<WpOrder> = {}) =>
    dealFromOrder(order(status, o), BUYER.uuid)!

  it("escrow: waits for the seller, can only cancel", () => {
    const d = as("escrow")
    expect(d.kind).toBe("compra")
    expect(d.turn).toBe("wait")
    expect(d.group).toBe("en-espera")
    expect(d.actions).toEqual(["cancelOrder"])
    expect(d.stepAt).toBe(1)
    expect(d.steps.map((s) => s.status)).toEqual(["done", "now", "todo"])
    expect(d.amount).toBe(10_250)
    expect(d.counterpart.name).toBe("Vendedor")
  })

  it("transferido: his turn, confirm or say he did not receive it, never cancel", () => {
    const d = as("transferido")
    expect(d.turn).toBe("me")
    expect(d.group).toBe("te-toca")
    expect(d.chipKey).toBe("toca")
    expect(d.actions).toEqual(["confirmReceipt", "openIncident"])
    expect(d.actions).not.toContain("cancelOrder")
  })

  it("revision: frozen, no actions, bad third step", () => {
    const d = as("revision", { incident: incident() })
    expect(d.turn).toBe("wait")
    expect(d.actions).toEqual([])
    expect(d.chip).toBe("bad")
    expect(d.steps.map((s) => s.status)).toEqual(["done", "done", "bad"])
  })

  it("completado and cancelado are history", () => {
    const done = as("completado")
    expect(done.group).toBe("terminados")
    expect(done.chip).toBe("ok")
    expect(done.stepAt).toBe(3)
    expect(done.steps.every((s) => s.status === "done")).toBe(true)
    expect(done.actions).toEqual([])

    const cancelled = as("cancelado")
    expect(cancelled.turn).toBe("done")
    expect(cancelled.chipKey).toBe("cancelado")
    expect(cancelled.stepAt).toBe(-1)
    expect(cancelled.steps.map((s) => s.status)).toEqual(["done", "todo", "todo"])
  })

  it("reembolsado reads as cancelado", () => {
    expect(as("reembolsado").state).toBe("cancelado")
  })
})

describe("dealFromOrder: seller", () => {
  const as = (status: WpOrderStatus, o: Partial<WpOrder> = {}) =>
    dealFromOrder(order(status, o), SELLER.uuid)!

  it("escrow: his turn, hands over or cancels", () => {
    const d = as("escrow")
    expect(d.kind).toBe("venta")
    expect(d.turn).toBe("me")
    expect(d.actions).toEqual(["markDelivered", "cancelOrder"])
    expect(d.counterpart.name).toBe("Compradora")
  })

  it("transferido: waits, may open an incident, cannot cancel", () => {
    const d = as("transferido")
    expect(d.turn).toBe("wait")
    expect(d.actions).toEqual(["openIncident"])
  })

  it("collects only his own lines of a multi-seller order", () => {
    const base = order("escrow")
    const other = { ...base.lines[0], id: 2, seller: person("other", "Otro"), lineTotal: 4_000 }
    const d = dealFromOrder({ ...base, lines: [...base.lines, other] }, SELLER.uuid)!
    expect(d.amount).toBe(10_000)
  })

  it("revision: no actions", () => {
    expect(as("revision", { incident: incident() }).actions).toEqual([])
  })
})

describe("dealFromOrder: strangers and admins", () => {
  it("returns null for someone who is not a party", () => {
    expect(dealFromOrder(order("escrow"), "stranger")).toBeNull()
    expect(dealFromOrder(order("escrow"), null)).toBeNull()
  })

  it("an admin sees the resolve buttons only on an open incident", () => {
    const open = dealFromOrder(order("revision", { incident: incident() }), "admin-uuid", {
      admin: true,
    })!
    expect(open.side).toBe("admin")
    expect(open.turn).toBe("me")
    expect(open.actions).toEqual(["resolveRelease", "resolveRefund"])

    const saga = dealFromOrder(order("revision"), "admin-uuid", { admin: true })!
    expect(saga.actions).toEqual([])
    expect(saga.turn).toBe("wait")

    const other = dealFromOrder(order("escrow"), "admin-uuid", { admin: true })!
    expect(other.actions).toEqual([])
  })

  it("a party who is also admin keeps the party's view", () => {
    const d = dealFromOrder(order("transferido"), BUYER.uuid, { admin: true })!
    expect(d.side).toBe("buyer")
  })
})

describe("groupDeals", () => {
  const deals = [
    dealFromOrder(order("transferido", { id: 1, createdAt: "2026-12-10T00:00:00Z" }), BUYER.uuid)!,
    dealFromOrder(order("transferido", { id: 2, createdAt: "2026-12-12T00:00:00Z" }), BUYER.uuid)!,
    dealFromOrder(order("escrow", { id: 3, createdAt: "2026-12-11T00:00:00Z" }), SELLER.uuid)!,
    dealFromOrder(order("completado", { id: 4 }), BUYER.uuid)!,
  ]

  it("groups by turn, newest first, with counts", () => {
    const g = groupDeals(deals)
    expect(g.groups.map((x) => x.id)).toEqual(["te-toca", "en-espera", "terminados"])
    expect(g.groups[0].deals.map((d) => d.order.id)).toEqual([2, 3, 1])
    expect(g.groups[2].deals.map((d) => d.order.id)).toEqual([4])
    expect(g.counts).toEqual({ todo: 4, compras: 3, ventas: 1 })
    expect(g.mine).toBe(3)
  })

  it("filters by side but counts over everything", () => {
    const g = groupDeals(deals, "ventas")
    expect(g.groups.flatMap((x) => x.deals).map((d) => d.order.id)).toEqual([3])
    expect(g.counts.todo).toBe(4)
    expect(groupDeals(deals, "compras").groups.flatMap((x) => x.deals)).toHaveLength(3)
  })
})

describe("deal refs", () => {
  it("round-trips every kind", () => {
    for (const ref of [
      { type: "order", id: 12 },
      { type: "offer", id: 5 },
      { type: "bid", id: 9 },
      { type: "trade", id: 31 },
    ] as const) {
      expect(parseDealRef(dealRef(ref))).toEqual(ref)
    }
  })

  it("uses the plain id for orders", () => {
    expect(dealRef({ type: "order", id: 41 })).toBe("41")
  })

  it("rejects junk", () => {
    for (const bad of [null, undefined, "", "x", "0", "-3", "of", "b-1", "1e3", "t0", "12abc"]) {
      expect(parseDealRef(bad)).toBeNull()
    }
  })
})

describe("reviewableSellers", () => {
  const other = person("seller-2", "Otra")
  const line2 = (seller: WpSeller) => ({ ...order("completado").lines[0], id: 2, seller })

  it("offers one review per seller of a completed purchase", () => {
    const o = order("completado")
    o.lines = [...o.lines, line2(other), line2(SELLER)]
    const d = dealFromOrder(o, BUYER.uuid)!
    expect(reviewableSellers(d).map((s) => s.uuid)).toEqual([SELLER.uuid, other.uuid])
  })

  it("skips the sellers already reviewed", () => {
    const o = order("completado", { reviewedSellers: [SELLER.uuid] })
    expect(reviewableSellers(dealFromOrder(o, BUYER.uuid)!)).toEqual([])
  })

  it("offers nothing before completion, to the seller or to an admin", () => {
    expect(reviewableSellers(dealFromOrder(order("transferido"), BUYER.uuid)!)).toEqual([])
    expect(reviewableSellers(dealFromOrder(order("completado"), SELLER.uuid)!)).toEqual([])
    expect(reviewableSellers(dealFromOrder(order("completado"), "admin", { admin: true })!)).toEqual([])
  })
})
