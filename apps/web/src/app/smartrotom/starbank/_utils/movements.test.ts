import { describe, expect, it } from "vitest"
import type { SBTransaction } from "../_types"
import {
  canRepeat, DEFAULT_FILTERS, filterMovements, hasActiveFilters, movementRef, pageOf,
  recentsFrom, relatedLink, repeatPaymentParams, sortNewestFirst, toMovement,
} from "./movements"

const OWNED = new Set([1, 2])
const DAY = 86_400_000
const NOW = new Date(2026, 11, 11, 12, 0).getTime()

function tx(over: Partial<SBTransaction> & { id: number }): SBTransaction {
  return {
    from: 1, to: 50, amount: 100, reason: "Transferencia", date: new Date(NOW - DAY).toISOString(),
    fromBalance: 900, toBalance: 100, type: "TRANSFERENCIA", fromName: "Luisca", toName: "Ash",
    fromType: "MAIN", toType: "MAIN", ...over,
  }
}

describe("movementRef", () => {
  it("is SB- plus the id in upper-case base36", () => {
    expect(movementRef(35)).toBe("SB-Z")
    expect(movementRef(4821)).toBe("SB-3PX")
    expect(movementRef(0)).toBe("SB-0")
  })
})

describe("toMovement", () => {
  it("reads an outgoing player transfer from the payer side", () => {
    const m = toMovement(tx({ id: 7 }), OWNED)
    expect(m).toMatchObject({ direction: "out", internal: false, accountId: 1, counterparty: "Ash", balanceAfter: 900, counterpartyAccountId: 50, ref: "SB-7" })
    expect(m.category).toBe("transfer")
  })

  it("reads an incoming row from the receiving account", () => {
    const m = toMovement(tx({ id: 8, from: 60, to: 2, fromName: "Misty", toName: "Ahorros", toBalance: 700 }), OWNED)
    expect(m).toMatchObject({ direction: "in", accountId: 2, accountName: "Ahorros", counterparty: "Misty", balanceAfter: 700 })
  })

  it("marks a move between the player's own accounts as internal", () => {
    const m = toMovement(tx({ id: 9, from: 1, to: 2, toName: "Ahorros", toType: "SECONDARY" }), OWNED)
    expect(m.internal).toBe(true)
    expect(m.counterpartyAccountId).toBeNull()
  })

  it("keeps a Cierre row from an archived account internal via the server flags", () => {
    const m = toMovement(
      tx({ id: 20, from: 9, to: 1, fromName: "Viajes", fromType: "SECONDARY", toName: "Luisca", reason: "Cierre de «Viajes»", fromOwned: true, toOwned: true }),
      OWNED,
    )
    expect(m.internal).toBe(true)
    expect(m.direction).toBe("out")
  })

  it("keeps an external row external when the flags say so", () => {
    const m = toMovement(tx({ id: 21, from: 60, to: 1, fromOwned: false, toOwned: true }), OWNED)
    expect(m).toMatchObject({ internal: false, direction: "in" })
    const o = toMovement(tx({ id: 22, from: 1, to: 50, fromOwned: true, toOwned: false }), new Set())
    expect(o).toMatchObject({ internal: false, direction: "out" })
  })

  it("falls back to isPayer when the owned set is unknown", () => {
    expect(toMovement(tx({ id: 1, isPayer: false }), new Set()).direction).toBe("in")
    expect(toMovement(tx({ id: 1, isPayer: true }), new Set()).direction).toBe("out")
  })

  it("names the system side Teras and prefers the API's display name", () => {
    expect(toMovement(tx({ id: 2, from: 0, to: 1, fromName: undefined, type: "PREMIO" }), OWNED).counterparty).toBe("Teras")
    expect(toMovement(tx({ id: 3, displayName: "Poké_Mart" }), OWNED).counterparty).toBe("Poké Mart")
  })

  it("categorises by ledger type before the reason wording", () => {
    expect(toMovement(tx({ id: 4, type: "MULTA", reason: "Pago de multa MUL-1: x" }), OWNED).category).toBe("fine")
    expect(toMovement(tx({ id: 5, type: undefined, reason: "Compra en tienda" }), OWNED).category).toBe("shop")
  })
})

describe("relatedLink", () => {
  it("parses the real reason strings", () => {
    expect(relatedLink("Wigglypop ORD-4B7C09EE — compra")).toMatchObject({ kind: "order", code: "ORD-4B7C09EE" })
    expect(relatedLink("Wigglypop ORD-4B7C09EE — reembolso")?.kind).toBe("order")
    expect(relatedLink("Pago de multa MUL-AB12: exceso de velocidad")).toMatchObject({ kind: "fine", code: "MUL-AB12" })
    expect(relatedLink("Devolución de multa MUL-AB12 (apelación APE-9 estimada)")).toMatchObject({ kind: "fineRefund", code: "MUL-AB12" })
    expect(relatedLink("Subasta SUB-7Q — parcela Pueblo #4")).toMatchObject({ kind: "auction", code: "SUB-7Q" })
    expect(relatedLink("Subasta S-0008 · 21.000 ₽")).toEqual({ kind: "auction", code: "S-0008", href: "/smartrotom/gobierno/subastas?id=8" })
    expect(relatedLink("Subasta S-0008 — parcela pueblo #3")).toMatchObject({ kind: "auction", code: "S-0008", href: "/smartrotom/gobierno/subastas?id=8" })
  })

  it("resolves nothing for plain concepts and never for taxi", () => {
    expect(relatedLink("Transferencia")).toBeNull()
    expect(relatedLink("Viaje en taxi a Ciudad Plateada")).toBeNull()
    expect(relatedLink("")).toBeNull()
    expect(relatedLink(undefined)).toBeNull()
  })
})

describe("filterMovements", () => {
  const list = [
    toMovement(tx({ id: 1, date: new Date(NOW - 2 * DAY).toISOString(), amount: 300 }), OWNED),
    toMovement(tx({ id: 2, date: new Date(NOW - 20 * DAY).toISOString(), from: 60, to: 1, fromName: "Misty", toName: "Luisca", amount: 50, type: "PREMIO", reason: "Premio liga" }), OWNED),
    toMovement(tx({ id: 3, date: new Date(NOW - 100 * DAY).toISOString(), from: 1, to: 2, toName: "Ahorros", toType: "SECONDARY", amount: 10 }), OWNED),
  ]

  it("applies the period", () => {
    expect(filterMovements(list, DEFAULT_FILTERS, NOW).map((m) => m.id)).toEqual([1, 2])
    expect(filterMovements(list, { ...DEFAULT_FILTERS, period: { kind: "days", days: 7 } }, NOW).map((m) => m.id)).toEqual([1])
    expect(filterMovements(list, { ...DEFAULT_FILTERS, period: { kind: "all" } }, NOW)).toHaveLength(3)
  })

  it("applies a Desde-hasta range inclusive of the last day", () => {
    const d = (n: number) => { const x = new Date(NOW - n * DAY); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}` }
    const got = filterMovements(list, { ...DEFAULT_FILTERS, period: { kind: "range", from: d(20), to: d(2) } }, NOW)
    expect(got.map((m) => m.id).sort()).toEqual([1, 2])
  })

  it("applies sentido, cuenta, categoría and search", () => {
    const all = { ...DEFAULT_FILTERS, period: { kind: "all" as const } }
    expect(filterMovements(list, { ...all, direction: "in" }, NOW).map((m) => m.id)).toEqual([2])
    expect(filterMovements(list, { ...all, account: 2 }, NOW).map((m) => m.id)).toEqual([3])
    expect(filterMovements(list, { ...all, category: "reward" }, NOW).map((m) => m.id)).toEqual([2])
    expect(filterMovements(list, { ...all, q: "misty" }, NOW).map((m) => m.id)).toEqual([2])
    expect(filterMovements(list, { ...all, q: "300" }, NOW).map((m) => m.id)).toEqual([1])
  })

  it("knows when filters differ from the default", () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false)
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, q: " x " })).toBe(true)
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, period: { kind: "all" } })).toBe(true)
  })
})

describe("pageOf", () => {
  const items = Array.from({ length: 45 }, (_, i) => i)
  it("slices and clamps", () => {
    expect(pageOf(items, 0, 20)).toMatchObject({ page: 0, pages: 3, total: 45 })
    expect(pageOf(items, 2, 20).items).toHaveLength(5)
    expect(pageOf(items, 99, 20).page).toBe(2)
    expect(pageOf(items, -3, 20).page).toBe(0)
    expect(pageOf([], 0)).toMatchObject({ pages: 1, items: [] })
  })
})

describe("recentsFrom", () => {
  it("lists distinct paid players, newest first, capped at four", () => {
    const rows = [10, 11, 12, 13, 14].map((acc, i) =>
      toMovement(tx({ id: i + 1, to: acc, toName: `P${acc}`, date: new Date(NOW - i * DAY).toISOString() }), OWNED))
    rows.push(toMovement(tx({ id: 99, to: 10, toName: "P10", date: new Date(NOW - 9 * DAY).toISOString() }), OWNED))
    const got = recentsFrom(rows, 4)
    expect(got.map((r) => r.accountId)).toEqual([10, 11, 12, 13])
  })

  it("skips internal moves, incoming rows and non-transfers", () => {
    const rows = [
      toMovement(tx({ id: 1, from: 1, to: 2, toType: "SECONDARY" }), OWNED),
      toMovement(tx({ id: 2, from: 60, to: 1 }), OWNED),
      toMovement(tx({ id: 3, type: "COMPRA", toType: "SHOP" }), OWNED),
    ]
    expect(recentsFrom(rows)).toEqual([])
  })
})

describe("repeatPaymentParams", () => {
  it("rebuilds the payment and is offered only for outgoing player transfers", () => {
    const m = toMovement(tx({ id: 5, amount: 250, reason: "Para el café" }), OWNED)
    expect(canRepeat(m)).toBe(true)
    expect(repeatPaymentParams(m)).toEqual({ modo: "enviar", para: "Ash", importe: "250", concepto: "Para el café", de: "1" })
    expect(canRepeat(toMovement(tx({ id: 6, from: 60, to: 1 }), OWNED))).toBe(false)
    expect(canRepeat(toMovement(tx({ id: 7, type: "COMPRA" }), OWNED))).toBe(false)
  })
})

describe("sortNewestFirst", () => {
  it("orders by date then id", () => {
    const d = new Date(NOW).toISOString()
    const a = toMovement(tx({ id: 1, date: d }), OWNED)
    const b = toMovement(tx({ id: 2, date: d }), OWNED)
    expect(sortNewestFirst([a, b]).map((m) => m.id)).toEqual([2, 1])
  })
})
