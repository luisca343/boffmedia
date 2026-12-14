import { describe, expect, it } from "vitest"
import type { EnrichedStop, TaxiConfig } from "../_types"
import { rejectionReason, ticketModel, type Msg, type TicketCtx } from "./ticket"

const cfg: TaxiConfig = {
  minimumFare: 100,
  pricePerBlock: 0.5,
  serviceAccountId: 9,
  tripConceptPrefix: "Taxi a ",
  bonotaxiEvery: 10,
  bonotaxiCap: 1500,
}
const fmt = (n: number) => String(n)

const bid: EnrichedStop = {
  id: "mercado_bidkea",
  x: 640,
  z: 220,
  name: "Mercado Bidkea",
  code: "BID",
  region: "Ciudad Teras",
  dist: 677,
  price: 439,
  bearing: 71,
  compass: "e",
  here: false,
  unaffordable: false,
} as EnrichedStop

const base: TicketCtx = {
  stop: bid,
  cfg,
  quote: null,
  bono: null,
  balance: 2000,
  inGame: true,
  origin: { x: 0, z: 0 },
  phase: "idle",
  armed: false,
  armViaKeyboard: false,
  receipt: null,
  rejectionCode: null,
  fmt,
  formatAt: () => "8 dic · 20:15",
}
const model = (over: Partial<TicketCtx> = {}) => ticketModel({ ...base, ...over })
const key = (x: unknown) => (x as Msg | null)?.key

describe("ticketModel", () => {
  it("nothing chosen, in the game: the empty ticket explains the fare", () => {
    const t = model({ stop: null })
    expect(t.state).toBe("empty")
    expect(t.flags.empty).toBe(true)
    expect(key(t.title)).toBe("ticket.emptyTitle")
    expect(t.lines).toHaveLength(2)
    expect(t.pay).toBeNull()
  })

  it("a chosen stop in reach is payable: fare lines, balance before and after, one pay button", () => {
    const t = model()
    expect(t.state).toBe("payable")
    expect(t.title).toBe("Mercado Bidkea")
    expect(t.lines.map((l) => l.value)).toEqual(["100 ¥", "339 ¥"])
    expect(t.meter.total).toBe("439 ¥")
    expect(t.saldo).toEqual({ before: "2000 ¥", after: "1561 ¥" })
    expect(t.pay?.disabled).toBe(false)
    expect(t.pay?.armed).toBe(false)
    expect(key(t.pay?.label)).toBe("ticket.pay.go")
  })

  it("armed: the pay button asks to confirm and says how to cancel", () => {
    const pointer = model({ armed: true })
    expect(pointer.state).toBe("armed")
    expect(pointer.pay?.armed).toBe(true)
    expect(key(pointer.pay?.hint)).toBe("ticket.hintArmedPointer")
    expect(key(pointer.announce)).toBe("announce.armed")
    expect(key(model({ armed: true, armViaKeyboard: true }).pay?.hint)).toBe("ticket.hintArmedKeyboard")
  })

  it("here: nothing to pay", () => {
    const t = model({ stop: { ...bid, here: true, dist: 2, price: 101 } })
    expect(t.state).toBe("here")
    expect(t.pay?.disabled).toBe(true)
    expect(t.lines).toEqual([])
    expect(t.saldo).toBeNull()
  })

  it("insufficient balance: pay disabled, the shortfall is stated, Starbank is linked", () => {
    const t = model({ balance: 300 })
    expect(t.state).toBe("insufficient")
    expect(t.pay?.disabled).toBe(true)
    expect(t.aviso?.tone).toBe("bad")
    expect((t.aviso?.title as Msg).values?.missing).toBe("139 ¥")
    expect(t.aviso?.link?.href).toBe("/smartrotom/starbank")
    expect(t.saldo?.after).toEqual({ key: "ticket.saldoShort" })
  })

  it("outside the game there is no origin, so no price, no fare lines and a disabled pay button", () => {
    const t = model({ inGame: false, origin: null, stop: { ...bid, dist: undefined, price: undefined, compass: undefined } })
    expect(t.state).toBe("outside")
    expect(t.lines).toEqual([])
    expect(t.saldo).toBeNull()
    expect(t.meter.total).toBe("— ¥")
    expect(t.pay?.disabled).toBe(true)
    expect(key(t.pay?.label)).toBe("ticket.pay.outside")
    expect(model({ inGame: false, origin: null, stop: null }).state).toBe("outside")
  })

  it("in the game but not yet located: waits instead of pricing", () => {
    const t = model({ origin: null, stop: { ...bid, dist: undefined, price: undefined, compass: undefined } })
    expect(t.state).toBe("locating")
    expect(t.lines).toEqual([])
    expect(t.pay?.disabled).toBe(true)
  })

  it("never prices a stop that has no distance, even with an origin and a config", () => {
    const t = model({ stop: { ...bid, dist: undefined, price: undefined } })
    expect(t.lines).toEqual([])
    expect(t.meter.total).toBe("— ¥")
  })

  it("travelling: the meter runs, the ticket cannot be closed, and it is announced", () => {
    const t = model({ phase: "travelling" })
    expect(t.state).toBe("travelling")
    expect(t.meter.tone).toBe("run")
    expect(t.progress).toBe(true)
    expect(t.showClose).toBe(false)
    expect(key(t.announce)).toBe("announce.travelling")
  })

  it("receipt: says what was CHARGED and the balance read back", () => {
    const t = model({ phase: "receipt", receipt: { stopId: bid.id, charged: 441, distance: 681, transactionId: 48213, tripId: 12, kind: "paid", sealedBox: 4, at: 1, balanceAfter: 1559 } })
    expect(t.state).toBe("receipt")
    expect(t.seal).toEqual({ key: "ticket.sealPaid" })
    expect(t.meter.total).toBe("441 ¥")
    const values = t.lines.map((l) => l.value)
    expect(values).toContain("441 ¥")
    expect(values).toContain("1559 ¥")
    expect(values).toContain("48213")
    expect((t.announce as Msg).values).toMatchObject({ charged: "441 ¥", balance: "1559 ¥" })
    expect(t.acts.map((a) => a.id)).toEqual(["new", "trips"])
  })

  it("receipt without a readable balance omits the new-balance line", () => {
    const t = model({ phase: "receipt", receipt: { stopId: bid.id, charged: 441, distance: 681, transactionId: 1, tripId: 1, kind: "paid", sealedBox: null, at: 1, balanceAfter: null } })
    expect(t.lines).toHaveLength(3)
    expect(key(t.announce)).toBe("announce.arrived")
  })

  it("rejected: nothing was charged, and the reason matches the server's code", () => {
    const t = model({ phase: "rejected", rejectionCode: "TAXI_UNSAFE_ARRIVAL" })
    expect(t.state).toBe("rejected")
    expect(key(t.title)).toBe("errors.unsafeArrival.title")
    expect(key(t.aviso?.title)).toBe("ticket.avisoNothingCharged")
    expect(t.acts.map((a) => a.id)).toEqual(["retry", "other"])
    expect(t.meter.total).toBe("0 ¥")
  })

  it("maps every taxi error code to a reason, and the rest to the generic one", () => {
    expect(rejectionReason("TAXI_PLAYER_OFFLINE")).toBe("playerOffline")
    expect(rejectionReason("TAXI_STOP_NOT_FOUND")).toBe("stopNotFound")
    expect(rejectionReason("TAXI_UNSAFE_ARRIVAL")).toBe("unsafeArrival")
    expect(rejectionReason("TAXI_IN_DUNGEON_RUN")).toBe("inDungeonRun")
    expect(rejectionReason("TAXI_SERVER_BUSY")).toBe("serverBusy")
    expect(rejectionReason("TAXI_INSUFFICIENT_FUNDS")).toBe("insufficientFunds")
    expect(rejectionReason("SOMETHING_ELSE")).toBe("generic")
    expect(rejectionReason(null)).toBe("generic")
  })

  it("exactly one state flag is true", () => {
    for (const t of [model(), model({ stop: null }), model({ armed: true }), model({ phase: "travelling" })]) {
      expect(Object.values(t.flags).filter(Boolean)).toHaveLength(1)
      expect(t.flags[t.state]).toBe(true)
    }
  })

  describe("Bonotaxi", () => {
    const quote = (over: Record<string, unknown> = {}) => ({
      distance: 677,
      base: 439,
      distanceFare: 339,
      discount: 0,
      total: 439,
      free: false,
      sealed: 3,
      ...over,
    })

    it("the server's quote replaces the estimate and the ticket says which box this trip stamps", () => {
      const t = model({ quote: quote({ distance: 700, base: 450, distanceFare: 350, total: 450 }) })
      expect(t.lines.map((l) => l.value)).toEqual(["100 ¥", "350 ¥"])
      expect(t.meter.total).toBe("450 ¥")
      expect(key(t.pay?.label)).toBe("ticket.pay.go")
      expect(t.bono).toEqual({ key: "ticket.bono.seals", values: { n: 4 } })
    })

    it("without a quote the estimate is shown and no box is promised", () => {
      const t = model({ quote: null })
      expect(t.meter.total).toBe("439 ¥")
      expect(t.bono).toBeNull()
    })

    it("a free trip under the cap: discount line, zero total, «Viajar gratis»", () => {
      const t = model({ quote: quote({ discount: 439, total: 0, free: true, sealed: 9 }) })
      expect(t.lines.at(-1)).toEqual({ label: { key: "ticket.lines.bonotaxi" }, value: "−439 ¥", tone: "neg" })
      expect(t.meter.total).toBe("0 ¥")
      expect(key(t.pay?.label)).toBe("ticket.pay.free")
      expect(t.bono).toEqual({ key: "ticket.bono.covers", values: { cap: "1500 ¥" } })
      expect(t.saldo?.after).toBe("2000 ¥")
    })

    it("a free trip over the cap still charges the remainder", () => {
      const t = model({ quote: quote({ base: 1600, distanceFare: 1500, discount: 1500, total: 100, free: true, sealed: 9 }) })
      expect(t.meter.total).toBe("100 ¥")
      expect(key(t.pay?.label)).toBe("ticket.pay.go")
    })

    it("armed and free: confirm says Gratis", () => {
      const t = model({ armed: true, quote: quote({ discount: 439, total: 0, free: true, sealed: 9 }) })
      expect(key(t.pay?.label)).toBe("ticket.pay.confirmFree")
    })

    it("an insufficient balance hides the Bonotaxi line", () => {
      const t = model({ balance: 300, quote: quote() })
      expect(t.state).toBe("insufficient")
      expect(t.bono).toBeNull()
    })

    it("the empty ticket shows the punch card and how many trips are missing", () => {
      const t = model({ stop: null, bono: { sealed: 4, freeNext: false } })
      expect(t.punch).toBe(4)
      expect(t.bono).toEqual({ key: "ticket.bono.missing", values: { n: 5 } })
      expect(model({ stop: null, bono: { sealed: 9, freeNext: true } }).bono).toEqual({ key: "ticket.bono.freeNext" })
      expect(model({ stop: null, bono: null }).punch).toBeNull()
    })

    it("a free receipt stamps Free, uses the trip number and says the card starts again", () => {
      const t = model({
        phase: "receipt",
        receipt: { stopId: bid.id, charged: 0, distance: 681, transactionId: null, tripId: 77, kind: "free", sealedBox: null, at: 1, balanceAfter: 2000 },
      })
      expect(t.seal).toEqual({ key: "ticket.sealFree" })
      expect(t.lines.map((l) => l.value)).toContain("77")
      expect(t.lines.some((l) => key(l.label) === "ticket.lines.operation")).toBe(false)
      expect(t.bono).toEqual({ key: "ticket.bono.receiptUsed" })
    })

    it("a paid receipt says which box was sealed", () => {
      const t = model({
        phase: "receipt",
        receipt: { stopId: bid.id, charged: 441, distance: 681, transactionId: 1, tripId: 3, kind: "paid", sealedBox: 5, at: 1, balanceAfter: null },
      })
      expect(t.bono).toEqual({ key: "ticket.bono.receiptSealed", values: { n: 5 } })
    })
  })
})
