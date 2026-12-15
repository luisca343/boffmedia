import { describe, expect, it } from "vitest"
import type { WpIncident, WpMon, WpMyBid, WpOffer, WpOrder, WpOrderStatus, WpSeller, WpTrade } from "../_types/market.types"
import {
  dealFromBid,
  dealFromOffer,
  dealFromOrder,
  dealFromTrade,
  dealRef,
  groupDeals,
  hoursLeft,
  isOrderDeal,
  lotOfLine,
  lotOfOrder,
  parseDealRef,
  reviewableSellers,
} from "./deals"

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

describe("dealFromOrder: automatic custody (trato-auto)", () => {
  it("offers no delivery buttons and nobody's turn while the server delivers", () => {
    const seller = dealFromOrder(order("escrow"), SELLER.uuid, { custody: "auto" })!
    expect(seller.auto).toBe(true)
    expect(seller.actions).toEqual(["cancelOrder"])
    expect(seller.turn).toBe("wait")
    const buyer = dealFromOrder(order("transferido"), BUYER.uuid, { custody: "auto" })!
    expect(buyer.actions).toEqual(["openIncident"])
    expect(buyer.turn).toBe("wait")
  })

  it("keeps the hand-over buttons when custody is mano or unknown", () => {
    expect(dealFromOrder(order("escrow"), SELLER.uuid)!.actions).toContain("markDelivered")
    expect(dealFromOrder(order("transferido"), BUYER.uuid, { custody: "mano" })!.actions).toContain("confirmReceipt")
    expect(dealFromOrder(order("escrow"), SELLER.uuid)!.auto).toBe(false)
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
    expect(g.groups[0].deals.map((d) => d.ref)).toEqual(["2", "3", "1"])
    expect(g.groups[2].deals.map((d) => d.ref)).toEqual(["4"])
    expect(g.counts).toEqual({ todo: 4, compras: 3, ventas: 1, ofertas: 0, cambios: 0, pujas: 0 })
    expect(g.mine).toBe(3)
  })

  it("filters by side but counts over everything", () => {
    const g = groupDeals(deals, "ventas")
    expect(g.groups.flatMap((x) => x.deals).map((d) => d.ref)).toEqual(["3"])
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

// ── offers and bids (SL4) ────────────────────────────────────────────────────

const NOW = Date.parse("2026-12-15T12:00:00Z")
const HOUR = 3_600_000
const iso = (offsetMs: number) => new Date(NOW + offsetMs).toISOString()

function offer(over: Partial<WpOffer> = {}): WpOffer {
  return {
    id: 5,
    listingId: 3,
    listingTitle: "Garchomp",
    buyerUuid: BUYER.uuid,
    buyerName: BUYER.username,
    sellerUuid: SELLER.uuid,
    sellerName: SELLER.username,
    amount: 9_000,
    qty: 1,
    status: "pendiente",
    createdAt: iso(-2 * HOUR),
    expiresAt: iso(46 * HOUR),
    counterAmount: null,
    counteredAt: null,
    listing: null,
    ...over,
  }
}

function bid(over: Partial<WpMyBid> = {}): WpMyBid {
  return {
    listingId: 8,
    listing: null,
    amount: 20_500,
    currentBid: 20_500,
    minNextBid: 20_600,
    outbid: false,
    status: "activo",
    endsAt: iso(5 * HOUR),
    createdAt: iso(-HOUR),
    ...over,
  }
}

describe("dealFromOffer", () => {
  it("seller: a pending offer is Te toca with accept, counter and reject", () => {
    const d = dealFromOffer(offer(), SELLER.uuid, NOW)!
    expect(d.kind).toBe("oferta-in")
    expect(d.turn).toBe("me")
    expect(d.group).toBe("te-toca")
    expect(d.actions).toEqual(["accept", "counter", "reject"])
    expect(d.counterpart).toEqual({ uuid: BUYER.uuid, name: BUYER.username })
    expect(d.amount).toBe(9_000)
    expect(d.ref).toBe("of5")
  })

  it("buyer: a pending offer waits and can only be withdrawn", () => {
    const d = dealFromOffer(offer(), BUYER.uuid, NOW)!
    expect(d.kind).toBe("oferta-out")
    expect(d.turn).toBe("wait")
    expect(d.group).toBe("en-espera")
    expect(d.actions).toEqual(["withdraw"])
    expect(d.counterpart.uuid).toBe(SELLER.uuid)
  })

  it("a counter-offer flips the turn: the buyer decides at the counter price", () => {
    const o = offer({ status: "contraoferta", counterAmount: 10_200, counteredAt: iso(-HOUR) })
    const buyer = dealFromOffer(o, BUYER.uuid, NOW)!
    expect(buyer.turn).toBe("me")
    expect(buyer.state).toBe("contra")
    expect(buyer.amount).toBe(10_200)
    expect(buyer.actions).toEqual(["acceptCounter", "declineCounter"])
    const seller = dealFromOffer(o, SELLER.uuid, NOW)!
    expect(seller.turn).toBe("wait")
    expect(seller.actions).toEqual([])
    expect(seller.amount).toBe(10_200)
  })

  it("a live offer past expiresAt reads caducada with no buttons", () => {
    const o = offer({ expiresAt: iso(-1) })
    for (const me of [BUYER.uuid, SELLER.uuid]) {
      const d = dealFromOffer(o, me, NOW)!
      expect(d.state).toBe("caducada")
      expect(d.turn).toBe("done")
      expect(d.group).toBe("terminados")
      expect(d.actions).toEqual([])
    }
    expect(dealFromOffer(offer({ status: "contraoferta", expiresAt: iso(-1) }), BUYER.uuid, NOW)!.state).toBe("caducada")
  })

  it("a legacy offer without expiresAt is left to the server's own status", () => {
    expect(dealFromOffer(offer({ expiresAt: null }), SELLER.uuid, NOW)!.state).toBe("pendiente")
  })

  it("ended offers are history for both sides", () => {
    for (const status of ["aceptada", "rechazada", "retirada", "caducada"] as const) {
      const d = dealFromOffer(offer({ status }), SELLER.uuid, NOW)!
      expect(d.turn).toBe("done")
      expect(d.chipKey).toBe(status)
    }
    expect(dealFromOffer(offer({ status: "aceptada" }), SELLER.uuid, NOW)!.chip).toBe("ok")
  })

  it("is nobody else's deal", () => {
    expect(dealFromOffer(offer(), "stranger", NOW)).toBeNull()
    expect(dealFromOffer(offer(), null, NOW)).toBeNull()
  })
})

describe("dealFromBid", () => {
  it("outbid while it runs is Te toca with Pujar de nuevo", () => {
    const d = dealFromBid(bid({ outbid: true, currentBid: 21_000 }), NOW)
    expect(d.state).toBe("superada")
    expect(d.turn).toBe("me")
    expect(d.actions).toEqual(["rebid"])
    expect(d.ref).toBe("b8")
    expect(d.amount).toBe(20_500)
  })

  it("leading while it runs waits", () => {
    const d = dealFromBid(bid(), NOW)
    expect(d.state).toBe("ganando")
    expect(d.turn).toBe("wait")
    expect(d.chip).toBe("ok")
    expect(d.actions).toEqual([])
  })

  it("closed on top is Ganada, outbid or cancelled is Perdida", () => {
    expect(dealFromBid(bid({ status: "vendido", endsAt: iso(-HOUR) }), NOW).state).toBe("ganada")
    expect(dealFromBid(bid({ status: "reservado", endsAt: iso(-HOUR) }), NOW).group).toBe("terminados")
    expect(dealFromBid(bid({ status: "vendido", outbid: true, endsAt: iso(-HOUR) }), NOW).state).toBe("perdida")
    expect(dealFromBid(bid({ status: "cancelado", endsAt: iso(-HOUR) }), NOW).state).toBe("perdida")
  })

  it("past endsAt but not closed yet stays Vas ganando", () => {
    const d = dealFromBid(bid({ endsAt: iso(-60_000) }), NOW)
    expect(d.state).toBe("ganando")
    expect(d.turn).toBe("wait")
  })
})

describe("offers and bids in Tratos", () => {
  const deals = [
    dealFromOrder(order("transferido", { id: 1 }), BUYER.uuid)!,
    dealFromOffer(offer({ id: 2 }), SELLER.uuid, NOW)!,
    dealFromOffer(offer({ id: 3, status: "contraoferta", counterAmount: 10_000 }), SELLER.uuid, NOW)!,
    dealFromBid(bid({ listingId: 4, outbid: true }), NOW),
  ]

  it("counts every filter and badges only the deals waiting on the viewer", () => {
    const g = groupDeals(deals)
    expect(g.counts).toEqual({ todo: 4, compras: 1, ventas: 0, ofertas: 2, cambios: 0, pujas: 1 })
    expect(g.mine).toBe(3)
    expect(g.groups[0].deals.map((d) => d.ref).sort()).toEqual(["1", "b4", "of2"])
    expect(g.groups[1].deals.map((d) => d.ref)).toEqual(["of3"])
  })

  it("filters offers and bids apart", () => {
    expect(groupDeals(deals, "ofertas").groups.flatMap((x) => x.deals)).toHaveLength(2)
    expect(groupDeals(deals, "pujas").groups.flatMap((x) => x.deals).map((d) => d.ref)).toEqual(["b4"])
  })

  it("tells order deals apart", () => {
    expect(deals.map(isOrderDeal)).toEqual([true, false, false, false])
  })
})

describe("hoursLeft", () => {
  it("rounds up, floors at 1 and says null once passed or unknown", () => {
    expect(hoursLeft(iso(46 * HOUR), NOW)).toBe(46)
    expect(hoursLeft(iso(46 * HOUR - 1), NOW)).toBe(46)
    expect(hoursLeft(iso(60_000), NOW)).toBe(1)
    expect(hoursLeft(iso(-1), NOW)).toBeNull()
    expect(hoursLeft(null, NOW)).toBeNull()
  })
})

// ── trades ──────────────────────────────────────────────────────────────────

const OWNER_UUID = "owner-uuid"
const PROPOSER_UUID = "proposer-uuid"
const STAMP = "2026-12-15T10:00:00Z"

function trade(over: Partial<WpTrade> = {}): WpTrade {
  return {
    id: 9,
    listingId: 4,
    listing: null,
    listingTitle: "Sylveon",
    proposer: { uuid: PROPOSER_UUID, username: "Proponente" },
    owner: { uuid: OWNER_UUID, username: "Dueña" },
    offered: { name: "Gible" } as WpMon,
    status: "aceptada",
    createdAt: "2026-12-15T09:00:00Z",
    respondedAt: null,
    proposerDeliveredAt: null,
    ownerDeliveredAt: null,
    proposerConfirmedAt: null,
    ownerConfirmedAt: null,
    completedAt: null,
    incident: null,
    ...over,
  }
}

describe("dealFromTrade", () => {
  it("a pending proposal is Te toca for the owner (accept, reject) and waits for the proposer (withdraw)", () => {
    const own = dealFromTrade(trade({ status: "pendiente" }), OWNER_UUID)!
    expect(own.kind).toBe("cambio-in")
    expect(own.turn).toBe("me")
    expect(own.group).toBe("te-toca")
    expect(own.actions).toEqual(["accept", "reject"])
    expect(own.counterpart).toEqual({ uuid: PROPOSER_UUID, name: "Proponente" })
    expect(own.steps.map((s) => s.status)).toEqual(["done", "now", "todo"])

    const prop = dealFromTrade(trade({ status: "pendiente" }), PROPOSER_UUID)!
    expect(prop.kind).toBe("cambio-out")
    expect(prop.turn).toBe("wait")
    expect(prop.actions).toEqual(["withdraw"])
    expect(prop.counterpart.name).toBe("Dueña")
  })

  it("agreed with no delivery: both sides must deliver, and may still cancel", () => {
    for (const me of [OWNER_UUID, PROPOSER_UUID]) {
      const d = dealFromTrade(trade(), me)!
      expect(d.state).toBe("acordado")
      expect(d.turn).toBe("me")
      expect(d.actions).toEqual(["markDelivered", "cancelTrade"])
      expect(d.stepAt).toBe(2)
    }
  })

  it("once I delivered I wait; once they delivered I may confirm; cancel is gone after any delivery", () => {
    const mineOnly = dealFromTrade(trade({ ownerDeliveredAt: STAMP }), OWNER_UUID)!
    expect(mineOnly.turn).toBe("wait")
    expect(mineOnly.actions).toEqual(["openIncident"])
    expect(mineOnly.mine.delivered).toBe(true)

    const theirsToo = dealFromTrade(trade({ ownerDeliveredAt: STAMP }), PROPOSER_UUID)!
    expect(theirsToo.turn).toBe("me")
    expect(theirsToo.actions).toEqual(["markDelivered", "confirmReceipt", "openIncident"])
    expect(theirsToo.theirs.delivered).toBe(true)
  })

  it("after both delivered, each confirms; confirmed and waiting reads Esperando", () => {
    const both = trade({ ownerDeliveredAt: STAMP, proposerDeliveredAt: STAMP })
    expect(dealFromTrade(both, OWNER_UUID)!.actions).toEqual(["confirmReceipt", "openIncident"])
    const confirmed = dealFromTrade({ ...both, ownerConfirmedAt: STAMP }, OWNER_UUID)!
    expect(confirmed.turn).toBe("wait")
    expect(confirmed.actions).toEqual(["openIncident"])
    expect(confirmed.mine.confirmed).toBe(true)
  })

  it("completed and cancelled trades are history with no buttons", () => {
    const done = dealFromTrade(trade({ status: "completada", completedAt: STAMP }), OWNER_UUID)!
    expect(done.turn).toBe("done")
    expect(done.chipKey).toBe("completado")
    expect(done.actions).toEqual([])
    expect(done.steps.every((s) => s.status === "done")).toBe(true)
    expect(dealFromTrade(trade({ status: "cancelada" }), OWNER_UUID)!.chipKey).toBe("cancelado")
    expect(dealFromTrade(trade({ status: "rechazada" }), PROPOSER_UUID)!.chipKey).toBe("rechazada")
  })

  it("an incident freezes the trade for the parties and gives an admin the two rulings", () => {
    const inc = {
      reason: "no_recibido" as const,
      text: "No ha llegado",
      openedBy: OWNER_UUID,
      openedAt: STAMP,
      resolution: null,
      resolvedBy: null,
      resolvedAt: null,
    }
    const t = trade({ status: "revision", ownerDeliveredAt: STAMP, incident: inc })
    const party = dealFromTrade(t, PROPOSER_UUID)!
    expect(party.chipKey).toBe("incidencia")
    expect(party.turn).toBe("wait")
    expect(party.actions).toEqual([])
    expect(party.steps[2].status).toBe("bad")
    const admin = dealFromTrade(t, "someone-else", { admin: true })!
    expect(admin.side).toBe("admin")
    expect(admin.turn).toBe("me")
    expect(admin.actions).toEqual(["resolveComplete", "resolveCancel"])
  })

  it("is nobody else's deal", () => {
    expect(dealFromTrade(trade(), "stranger")).toBeNull()
    expect(dealFromTrade(trade(), null)).toBeNull()
  })

  it("lists under its own filter with the t<id> ref", () => {
    const d = dealFromTrade(trade({ status: "pendiente" }), OWNER_UUID)!
    expect(d.ref).toBe("t9")
    expect(parseDealRef("t9")).toEqual({ type: "trade", id: 9 })
    const g = groupDeals([d], "cambios")
    expect(g.counts.cambios).toBe(1)
    expect(g.groups[0].deals).toHaveLength(1)
    expect(groupDeals([d], "compras").groups.flatMap((x) => x.deals)).toHaveLength(0)
  })
})

describe("Lotes in Tratos", () => {
  const mon = (name: string) => ({ name }) as unknown as WpMon
  const lotOrder = (status: WpOrderStatus) => {
    const base = order(status)
    return {
      ...base,
      lines: [
        { ...base.lines[0], kind: "bundle" as const, title: "Trio para empezar", mons: [mon("Eevee"), mon("Riolu"), mon("Magikarp")] },
      ],
    }
  }

  it("reads a bundle line by its own title and member count", () => {
    expect(lotOfLine(lotOrder("escrow").lines[0])).toEqual({ title: "Trio para empezar", count: 3 })
    expect(lotOfOrder(lotOrder("escrow"))).toEqual({ title: "Trio para empezar", count: 3 })
  })

  it("a single Pokémon or an item is not a lot", () => {
    expect(lotOfLine(order("escrow").lines[0])).toBeNull()
    expect(lotOfOrder(order("escrow"))).toBeNull()
  })

  it("a lot order is one deal with the usual turns: the seller delivers once, the buyer confirms once", () => {
    const seller = dealFromOrder(lotOrder("escrow"), SELLER.uuid)
    expect(seller?.actions).toEqual(["markDelivered", "cancelOrder"])
    const buyer = dealFromOrder(lotOrder("transferido"), BUYER.uuid)
    expect(buyer?.actions).toEqual(["confirmReceipt", "openIncident"])
    expect(buyer?.order.lines).toHaveLength(1)
  })

  it("an incident freezes the whole lot", () => {
    const d = dealFromOrder({ ...lotOrder("revision"), incident: incident() }, BUYER.uuid)
    expect(d?.state).toBe("revision")
    expect(d?.actions).toEqual([])
  })
})
