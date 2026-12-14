import { describe, expect, it } from "vitest"
import type { EnrichedStop, TaxiConfig } from "../_types"
import { lampOf, rejectionReason, ticketModel, type Msg, type TicketCtx } from "./ticket"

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
  mode: "game",
  stale: false,
  inDungeonRun: false,
  riders: null,
  ridersAboard: 0,
  invite: null,
  origins: [],
  originId: null,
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

  describe("Consulta (logged in, not in Teras right now)", () => {
    const origins = [
      { id: "spawn", code: "SPA", name: "Spawn" },
      { id: "mercado_bidkea", code: "BID", name: "Mercado Bidkea" },
    ]
    const consulta = (over: Partial<TicketCtx> = {}) => model({ mode: "offline", origins, originId: "spawn", origin: { x: 0, z: 0 }, ...over })

    it("nothing chosen: the kicker, the origin selector and no pay button", () => {
      const t = consulta({ stop: null })
      expect(t.state).toBe("consulta")
      expect(key(t.kicker)).toBe("ticket.consulta.kicker")
      expect(t.consulta?.options.map((o) => [o.code, o.on])).toEqual([
        ["SPA", true],
        ["BID", false],
      ])
      expect((t.consulta?.now as Msg).values?.stop).toBe("Spawn")
      expect(t.pay).toBeNull()
    })

    it("a chosen stop is priced from the origin stop, never payable, with no balance or Bonotaxi lines", () => {
      const t = consulta({ quote: { distance: 677, base: 439, distanceFare: 339, discount: 0, total: 439, free: false, sealed: 9, riders: 0, surcharge: 0 }, bono: { sealed: 9, freeNext: true } })
      expect(t.state).toBe("consulta")
      expect(key(t.kicker)).toBe("ticket.consulta.kickerTo")
      expect(t.meter.total).toBe("439 ¥")
      expect(key(t.meter.label)).toBe("ticket.meter.estimate")
      expect(t.pay?.disabled).toBe(true)
      expect(key(t.pay?.label)).toBe("ticket.pay.consulta")
      expect(t.saldo).toBeNull()
      expect(t.bono).toBeNull()
      expect(t.lines.some((l) => key(l.label) === "ticket.lines.bonotaxi")).toBe(false)
      expect(key(t.route?.from?.title)).toBe("ticket.routeFromStop")
    })

    it("still cannot pay while the fare model or the origin has not arrived", () => {
      const t = consulta({ origin: null, stop: { ...bid, dist: undefined, price: undefined, compass: undefined } })
      expect(t.state).toBe("consulta")
      expect(t.lines).toEqual([])
      expect(t.pay?.disabled).toBe(true)
      expect(t.meter.total).toBe("— ¥")
    })
  })

  describe("a player inside a dungeon run", () => {
    it("disables pay with No puedes viajar ahora and says why, before anything is charged", () => {
      const t = model({ inDungeonRun: true })
      expect(t.state).toBe("dungeon")
      expect(t.pay?.disabled).toBe(true)
      expect(key(t.pay?.label)).toBe("ticket.pay.dungeon")
      expect(t.aviso?.tone).toBe("bad")
      expect(key(t.aviso?.title)).toBe("ticket.avisoDungeon")
    })

    it("outranks an armed button, so a dungeon that starts mid-arm cannot be paid", () => {
      expect(model({ inDungeonRun: true, armed: true }).pay?.disabled).toBe(true)
    })
  })

  describe("a stale reading", () => {
    const quote = { distance: 677, base: 439, distanceFare: 339, discount: 439, total: 0, free: true, sealed: 9, riders: 0, surcharge: 0 }

    it("warns that the final price is the server's and hides the Bonotaxi lines", () => {
      const t = model({ stale: true, quote })
      expect(key(t.aviso?.title)).toBe("ticket.avisoStale")
      expect(t.bono).toBeNull()
      expect(t.lines.some((l) => key(l.label) === "ticket.lines.bonotaxi")).toBe(false)
      expect(t.meter.total).toBe("439 ¥")
      expect(t.pay?.disabled).toBe(false)
    })

    it("keeps the warning when the button is armed", () => {
      expect(key(model({ stale: true, armed: true }).aviso?.title)).toBe("ticket.avisoStale")
    })

    it("does not bury a bigger problem: insufficient funds keeps its own aviso", () => {
      expect(key(model({ stale: true, balance: 300 }).aviso?.title)).toBe("ticket.avisoShort")
    })
  })

  it("a browser still waiting for its first reading waits instead of pricing", () => {
    const t = model({ mode: "browser", origin: null, stop: null })
    expect(t.state).toBe("locating")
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
    const t = model({ phase: "receipt", receipt: { stopId: bid.id, charged: 441, distance: 681, transactionId: 48213, tripId: 12, kind: "paid", sealedBox: 4, riders: 0, leftBehind: [], at: 1, balanceAfter: 1559 } })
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
    const t = model({ phase: "receipt", receipt: { stopId: bid.id, charged: 441, distance: 681, transactionId: 1, tripId: 1, kind: "paid", sealedBox: null, riders: 0, leftBehind: [], at: 1, balanceAfter: null } })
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
      riders: 0,
      surcharge: 0,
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
        receipt: { stopId: bid.id, charged: 0, distance: 681, transactionId: null, tripId: 77, kind: "free", sealedBox: null, riders: 0, leftBehind: [], at: 1, balanceAfter: 2000 },
      })
      expect(t.seal).toEqual({ key: "ticket.sealFree" })
      expect(t.lines.map((l) => l.value)).toContain("77")
      expect(t.lines.some((l) => key(l.label) === "ticket.lines.operation")).toBe(false)
      expect(t.bono).toEqual({ key: "ticket.bono.receiptUsed" })
    })

    it("a free trip over the cap stamps Paid: the receipt shows what was charged, like Mis viajes", () => {
      const t = model({
        phase: "receipt",
        receipt: { stopId: bid.id, charged: 100, distance: 3000, transactionId: 912, tripId: 78, kind: "free", sealedBox: null, riders: 0, leftBehind: [], at: 1, balanceAfter: 1900 },
      })
      expect(t.seal).toEqual({ key: "ticket.sealPaid" })
      expect(t.bono).toEqual({ key: "ticket.bono.receiptUsed" })
    })

    it("a paid receipt says which box was sealed", () => {
      const t = model({
        phase: "receipt",
        receipt: { stopId: bid.id, charged: 441, distance: 681, transactionId: 1, tripId: 3, kind: "paid", sealedBox: 5, riders: 0, leftBehind: [], at: 1, balanceAfter: null },
      })
      expect(t.bono).toEqual({ key: "ticket.bono.receiptSealed", values: { n: 5 } })
    })
  })
})

describe("group trips", () => {
  const quoteWith = (over: Record<string, unknown> = {}) => ({
    distance: 677,
    base: 439,
    distanceFare: 339,
    discount: 0,
    total: 439,
    free: false,
    sealed: 3,
    riders: 0,
    surcharge: 0,
    ...over,
  })
  const row = (over: Record<string, unknown> = {}) => ({
    uuid: "u1",
    name: "MistyAqua",
    distance: 3,
    canInvite: true,
    state: "idle" as const,
    invitationId: null,
    ...over,
  })

  it("lists the players near with Invitar, and a far one disabled", () => {
    const t = model({ riders: [row(), row({ uuid: "u2", name: "Far", distance: 12, canInvite: false })] })
    expect(t.group?.rows.map((r) => [r.name, r.action.kind, r.action.disabled])).toEqual([
      ["MistyAqua", "invite", false],
      ["Far", "invite", true],
    ])
    expect(key(t.group?.rows[1].status)).toBe("ticket.group.far")
    expect(t.group?.rows[0].initials).toBe("MI")
  })

  it("no block when nobody is near or the game server cannot say", () => {
    expect(model({ riders: [] }).group).toBeNull()
    expect(model({ riders: null }).group).toBeNull()
  })

  it("a pending invitation disables paying: Esperando a <name>", () => {
    const t = model({ riders: [row({ state: "pending", invitationId: "i1" })] })
    expect(t.group?.rows[0].action.kind).toBe("withdraw")
    expect(key(t.pay?.label)).toBe("ticket.pay.waiting")
    expect((t.pay?.label as Msg).values).toMatchObject({ name: "MistyAqua" })
    expect(t.pay?.disabled).toBe(true)
    expect(key(t.announce)).toBe("announce.waiting")
  })

  it("accepted riders are priced by the server's quote: +60 % line and a group pay label", () => {
    const t = model({
      riders: [row({ state: "aboard", invitationId: "i1" })],
      ridersAboard: 1,
      quote: quoteWith({ riders: 1, surcharge: 264, total: 703 }),
    })
    const riders = t.lines.find((l) => key(l.label) === "ticket.lines.riders")
    expect(riders?.value).toBe("+264 ¥")
    expect(((riders?.label as Msg).values as Record<string, unknown>).pct).toBe(60)
    expect(key(t.pay?.label)).toBe("ticket.pay.goGroup")
    expect(t.meter.total).toBe("703 ¥")
  })

  it("until the server's quote agrees with who is aboard, nothing can be paid", () => {
    const t = model({ riders: [row({ state: "aboard" })], ridersAboard: 1, quote: quoteWith() })
    expect(t.pay?.disabled).toBe(true)
    expect(key(t.pay?.label)).toBe("ticket.pay.pricing")
    expect(model({ riders: [row({ state: "aboard" })], ridersAboard: 1, quote: null }).pay?.disabled).toBe(true)
  })

  it("the Bonotaxi covers the base, the riders are still charged", () => {
    const t = model({
      riders: [row({ state: "aboard" })],
      ridersAboard: 1,
      quote: quoteWith({ riders: 1, surcharge: 264, discount: 439, total: 264, free: true, sealed: 9 }),
    })
    expect(t.meter.total).toBe("264 ¥")
    expect(t.pay?.disabled).toBe(false)
  })

  it("no group block inside a dungeon or when already at the stop", () => {
    expect(model({ riders: [row()], inDungeonRun: true }).group).toBeNull()
    expect(model({ riders: [row()], stop: { ...bid, here: true } as EnrichedStop }).group).toBeNull()
  })

  it("the caller's receipt counts the riders and names who stayed behind", () => {
    const t = model({
      phase: "receipt",
      receipt: { stopId: bid.id, charged: 703, distance: 681, transactionId: 1, tripId: 3, kind: "paid", sealedBox: 5, riders: 1, leftBehind: ["Far"], at: 1, balanceAfter: null },
    })
    expect(t.lines.some((l) => key(l.label) === "ticket.lines.ridersCount" && l.value === "1")).toBe(true)
    expect(key(t.aviso?.title)).toBe("ticket.avisoLeft")
  })
})

describe("the invited rider's ticket", () => {
  const invite = (over: Record<string, unknown> = {}) => ({
    id: "i1",
    callerName: "MistyAqua",
    stopId: bid.id,
    status: "pending" as const,
    outcome: null,
    ...over,
  })

  it("Te invitan: who takes you, the share is 0, Subir and No, gracias", () => {
    const t = model({ invite: invite() })
    expect(t.state).toBe("invited")
    expect(key(t.kicker)).toBe("ticket.invite.kicker")
    expect((t.title as Msg).values).toMatchObject({ caller: "MistyAqua" })
    expect(t.meter.total).toBe("0 ¥")
    expect(t.acts.map((a) => a.id)).toEqual(["board", "decline"])
    expect(t.pay).toBeNull()
  })

  it("after Subir the ticket waits for the caller, with no way to pay", () => {
    const t = model({ invite: invite({ status: "accepted" }) })
    expect(t.state).toBe("aboard")
    expect(t.acts).toEqual([])
    expect(t.progress).toBe(true)
  })

  it("arrived: a Guest receipt that stamps no box", () => {
    const t = model({ invite: invite({ status: "done", outcome: "ok" }) })
    expect(t.state).toBe("guest")
    expect(key(t.seal)).toBe("ticket.sealGuest")
    expect(key(t.bono)).toBe("ticket.bono.guest")
    expect(t.meter.total).toBe("0 ¥")
  })

  it("left behind: says why, charges nothing", () => {
    const far = model({ invite: invite({ status: "done", outcome: "too_far" }) })
    expect(far.state).toBe("left")
    expect(key(far.paragraph)).toBe("ticket.invite.leftFar")
    expect(key(far.aviso?.title)).toBe("ticket.avisoNothingCharged")
    expect(key(model({ invite: invite({ status: "done", outcome: "unsafe" }) }).paragraph)).toBe("ticket.invite.leftOther")
  })
})

describe("lampOf", () => {
  const ctx = { mode: "game" as const, travelling: false, inDungeonRun: false, stale: false, ageMs: 4000 }

  it("LIBRE says where the position comes from", () => {
    expect(lampOf(ctx)).toEqual({ kind: "free", sub: "free.game" })
    expect(lampOf({ ...ctx, mode: "browser" })).toEqual({ kind: "free", sub: "free.browser" })
  })

  it("SIN SERVICIO outranks everything when the player is not in Teras", () => {
    expect(lampOf({ ...ctx, mode: "offline", travelling: true, inDungeonRun: true, stale: true }).kind).toBe("out")
  })

  it("OCUPADO is travelling first, then the dungeon", () => {
    expect(lampOf({ ...ctx, travelling: true, inDungeonRun: true })).toEqual({ kind: "busy", sub: "busy.travelling" })
    expect(lampOf({ ...ctx, inDungeonRun: true })).toEqual({ kind: "busy", sub: "busy.dungeon" })
  })

  it("POSICIÓN ANTIGUA counts whole minutes, never less than one", () => {
    expect(lampOf({ ...ctx, stale: true, ageMs: 61_000 })).toEqual({ kind: "stale", sub: "stale.sub", minutes: 1 })
    expect(lampOf({ ...ctx, stale: true, ageMs: 185_000 }).minutes).toBe(3)
  })
})
