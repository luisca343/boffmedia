import type { TaxiQuote } from "@boffmedia/shared"
import type { EnrichedStop, Position, TaxiConfig } from "../_types"
import { endsMsg } from "./events"
import { fareLines } from "./fare"

/**
 * Everything the ticket can say, as DATA. `ticketModel` decides which state the ticket is in
 * and what each part of it reads; it returns i18n keys and ICU values, never copy, so the
 * one place that knows every state is testable without React or a translation catalogue.
 * `Ticket.tsx` only renders it.
 *
 * Keys are paths under the `taxi` namespace. A value may itself be a message (a compass
 * point, say) — the renderer resolves those first.
 */
export interface Msg {
  key: string
  values?: Record<string, string | number | Msg>
}
/** A string is verbatim (a stop name, a number); a Msg is translated. */
export type Text = string | Msg

export type TicketState =
  | "empty"
  | "payable"
  | "armed"
  | "here"
  | "insufficient"
  | "dungeon"
  | "consulta"
  | "locating"
  | "travelling"
  | "receipt"
  | "rejected"

export interface Receipt {
  stopId: string
  charged: number
  distance: number
  /** The ledger operation; null when nothing was charged (a free Bonotaxi trip). */
  transactionId: number | null
  /** The trip row id, shown as «Viaje n.º» when there is no operation. */
  tripId: number | null
  /** `free` when the Bonotaxi covered the trip. */
  kind: "paid" | "free"
  /** The box this trip sealed (1 to 9), read back from the server; null for a free trip or when unread. */
  sealedBox: number | null
  at: number
  /** The balance read back after the trip, or null when there is no account to read. */
  balanceAfter: number | null
}

/** The player's Bonotaxi card, from `GET /taxi/trips/me`. */
export interface BonoState {
  /** Boxes sealed, 0 to 9. */
  sealed: number
  /** The next trip is the free one. */
  freeNext: boolean
}

/** Where the viewer is: in the game, in a browser with the player online, or in a browser without service. */
export type TicketMode = "game" | "browser" | "offline"

/** A stop the Consulta origin selector can start from. */
export interface OriginOption {
  id: string
  code: string
  name: string
}

export interface TicketCtx {
  stop: EnrichedStop | null
  cfg: TaxiConfig | null
  /** The server's price for this stop from the live position; null until it arrives (or if it fails). */
  quote: TaxiQuote | null
  /** The Bonotaxi card; null when it could not be read. */
  bono: BonoState | null
  balance: number | null
  mode: TicketMode
  /** The last reading of the player's position is old: the price shown is an estimate and the server fixes the final one. */
  stale: boolean
  /** The server says the player is inside a dungeon run, where the taxi will not take them. */
  inDungeonRun: boolean
  /** Consulta only: every stop, to choose where the fare is measured from. */
  origins: OriginOption[]
  /** Consulta only: the stop the fares are measured from. */
  originId: string | null
  /** Where the fare is measured from: the player, or in Consulta the chosen stop. Null: not read — nothing is priced. */
  origin: Position | null
  phase: "idle" | "travelling" | "receipt" | "rejected"
  armed: boolean
  armViaKeyboard: boolean
  receipt: Receipt | null
  /** The ApiErrorCode of the refusal, when there is one. */
  rejectionCode: string | null
  /** Number to text with the locale's thousands separator. */
  fmt: (n: number) => string
  /** Instant to «8 dic · 20:15». */
  formatAt: (ts: number) => string
}

export interface TicketLine {
  label: Text
  value: Text
  tone?: "strong" | "neg"
}

export interface TicketModel {
  state: TicketState
  /** Exactly one is true. */
  flags: Record<TicketState, boolean>
  /** `pay`: the pay ticket (stop chosen, stays on narrow layouts). `vacio`: nothing chosen yet (hidden on narrow layouts). */
  variant: "pay" | "vacio" | null
  code: string | null
  kicker: Msg
  title: Text
  sub: Text | null
  /** Label of the «Desglose» toggle shown on the 720–1199 px strip. */
  more: Msg | null
  /** Consulta: the origin selector («¿Desde dónde saldrías?»). Null in every other state. */
  consulta: { now: Msg; options: (OriginOption & { on: boolean })[] } | null
  /** The Bonotaxi punch card: boxes sealed (0 to 9). Shown on the empty ticket only. */
  punch: number | null
  /** The one-line Bonotaxi note under the lines. */
  bono: Msg | null
  /** The stop whose star is shown (favourite toggle). */
  starFor: string | null
  showClose: boolean
  seal: Msg | null
  paragraph: Msg | null
  progress: boolean
  route: { from: { title: Text; sub: string } | null; to: { title: Text; sub: string } } | null
  /** A hunt beside the chosen stop: «<title>» and «Caza a N b de la parada · termina en …». */
  event: { title: string; sub: Msg } | null
  lines: TicketLine[]
  saldo: { before: string; after: Text } | null
  aviso: { tone: "bad" | "ok" | null; title: Msg; body: Msg | null; link: { label: Msg; href: string } | null } | null
  meter: { tone: "idle" | "run" | null; label: Msg; total: string }
  pay: { label: Msg; disabled: boolean; armed: boolean; viaKeyboard: boolean; hint: Msg | null } | null
  acts: { id: "new" | "retry" | "other" | "trips"; label: Msg; primary: boolean }[]
  /** What a screen reader hears when the trip changes state. */
  announce: Msg | null
}

export const STARBANK_HREF = "/smartrotom/starbank"

const m = (key: string, values?: Msg["values"]): Msg => ({ key, values })

/** Boxes on the Bonotaxi card before the free one. */
export const BONO_BOXES = 9

export type RejectionReason =
  | "playerOffline"
  | "stopNotFound"
  | "unsafeArrival"
  | "inDungeonRun"
  | "serverBusy"
  | "insufficientFunds"
  | "generic"

const REASONS: Record<string, RejectionReason> = {
  TAXI_PLAYER_OFFLINE: "playerOffline",
  TAXI_STOP_NOT_FOUND: "stopNotFound",
  TAXI_UNSAFE_ARRIVAL: "unsafeArrival",
  TAXI_IN_DUNGEON_RUN: "inDungeonRun",
  TAXI_SERVER_BUSY: "serverBusy",
  TAXI_INSUFFICIENT_FUNDS: "insufficientFunds",
}

export function rejectionReason(code: string | null): RejectionReason {
  return (code && REASONS[code]) || "generic"
}

const ALL_FALSE: Record<TicketState, boolean> = {
  empty: false,
  payable: false,
  armed: false,
  here: false,
  insufficient: false,
  dungeon: false,
  consulta: false,
  locating: false,
  travelling: false,
  receipt: false,
  rejected: false,
}

function blank(state: TicketState, ctx: TicketCtx): TicketModel {
  return {
    state,
    flags: { ...ALL_FALSE, [state]: true },
    variant: null,
    code: ctx.stop?.code ?? null,
    kicker: m("ticket.kicker"),
    title: "",
    sub: null,
    more: null,
    consulta: null,
    punch: null,
    bono: null,
    starFor: null,
    showClose: false,
    seal: null,
    paragraph: null,
    progress: false,
    route: null,
    event: null,
    lines: [],
    saldo: null,
    aviso: null,
    meter: { tone: "idle", label: m("ticket.meter.total"), total: `${ctx.fmt(0)} ¥` },
    pay: null,
    acts: [],
    announce: null,
  }
}

const coords = (fmt: (n: number) => string, p: { x: number; z: number }) => `${fmt(p.x)}, ${fmt(p.z)}`
const yen = (fmt: (n: number) => string, n: number) => `${fmt(n)} ¥`

/** The ticket for the chosen stop, with the hunt beside it when there is one and the trip is still ahead. */
export function ticketModel(ctx: TicketCtx): TicketModel {
  const t = baseModel(ctx)
  const e = ctx.stop?.event
  if (e && t.variant === "pay" && !t.flags.receipt && !t.flags.rejected && !t.flags.travelling) {
    const ends = endsMsg(e.minutesLeft)
    const where = m("events.ticketSub", { type: m(`events.type.${e.type}`), n: ctx.fmt(e.distance) })
    t.event = { title: e.title, sub: ends ? m("events.ticketSubEnds", { where, ends }) : where }
  }
  return t
}

function baseModel(ctx: TicketCtx): TicketModel {
  const { stop, cfg, origin, fmt } = ctx
  const originName = ctx.origins.find((o) => o.id === ctx.originId)?.name ?? null

  // ── a refusal or a trip already settled: the ticket tells the story, whatever the estimate says ──
  if (stop && ctx.phase === "rejected") {
    const reason = rejectionReason(ctx.rejectionCode)
    const t = blank("rejected", ctx)
    t.variant = "pay"
    t.kicker = m("ticket.kickerRejected")
    t.title = m(`errors.${reason}.title`)
    t.sub = stop.name
    t.paragraph = m(`errors.${reason}.body`)
    t.aviso = {
      tone: "ok",
      title: m("ticket.avisoNothingCharged"),
      body: ctx.balance != null ? m("ticket.avisoBalanceKept", { balance: yen(fmt, ctx.balance) }) : null,
      link: null,
    }
    t.more = m("ticket.moreDetail")
    t.meter = { tone: "idle", label: m("ticket.meter.charged"), total: yen(fmt, 0) }
    t.acts = [
      { id: "retry", label: m("ticket.acts.retry"), primary: true },
      { id: "other", label: m("ticket.acts.otherStop"), primary: false },
    ]
    t.announce = m("announce.rejected", { title: m(`errors.${reason}.title`) })
    return t
  }

  if (stop && ctx.phase === "receipt" && ctx.receipt) {
    const r = ctx.receipt
    const t = blank("receipt", ctx)
    t.variant = "pay"
    t.kicker = m("ticket.kickerReceipt")
    t.title = m("ticket.titleArrived", { stop: stop.name })
    t.sub = ctx.formatAt(r.at)
    t.more = m("ticket.moreReceipt")
    t.seal = m(r.kind === "free" ? "ticket.sealFree" : "ticket.sealPaid")
    t.lines = [
      { label: m("ticket.lines.charged"), value: yen(fmt, r.charged), tone: "strong" },
      { label: m("ticket.lines.distance"), value: m("ticket.blocks", { n: fmt(r.distance) }) },
      // A free trip has no ledger operation: its own trip number stands in for it.
      r.transactionId != null
        ? { label: m("ticket.lines.operation"), value: String(r.transactionId) }
        : { label: m("ticket.lines.tripNo"), value: r.tripId != null ? String(r.tripId) : "—" },
    ]
    if (r.kind === "free") t.bono = m("ticket.bono.receiptUsed")
    else if (r.sealedBox != null) t.bono = m("ticket.bono.receiptSealed", { n: r.sealedBox })
    if (r.balanceAfter != null) t.lines.push({ label: m("ticket.lines.newBalance"), value: yen(fmt, r.balanceAfter), tone: "strong" })
    t.meter = { tone: "idle", label: m("ticket.meter.charged"), total: yen(fmt, r.charged) }
    t.acts = [
      { id: "new", label: m("ticket.acts.newTrip"), primary: true },
      { id: "trips", label: m("ticket.acts.trips"), primary: false },
    ]
    t.announce =
      r.balanceAfter != null
        ? m("announce.arrivedWithBalance", { stop: stop.name, charged: yen(fmt, r.charged), balance: yen(fmt, r.balanceAfter) })
        : m("announce.arrived", { stop: stop.name, charged: yen(fmt, r.charged) })
    return t
  }

  // ── nothing chosen ─────────────────────────────────────────────────────────
  if (!stop) {
    if (ctx.mode === "offline") {
      const t = blank("consulta", ctx)
      t.kicker = m("ticket.consulta.kicker")
      t.title = m("ticket.consulta.title")
      t.sub = originName ? m("ticket.consulta.sub", { stop: originName }) : null
      t.paragraph = m("ticket.consulta.body")
      t.more = m("ticket.moreOrigin")
      t.consulta = consultaOf(ctx, originName)
      t.meter = { tone: "idle", label: m("ticket.meter.total"), total: "— ¥" }
      return t
    }
    if (!origin) {
      const t = blank("locating", ctx)
      t.kicker = m("ticket.kicker")
      t.title = m("ticket.locatingTitle")
      t.paragraph = m("ticket.locatingBody")
      t.meter = { tone: "idle", label: m("ticket.meter.total"), total: "— ¥" }
      return t
    }
    const t = blank("empty", ctx)
    t.variant = "vacio"
    t.title = m("ticket.emptyTitle")
    t.paragraph = m("ticket.emptyBody")
    if (cfg) {
      t.lines = [
        { label: m("ticket.lines.flag"), value: yen(fmt, cfg.minimumFare) },
        { label: m("ticket.lines.perBlock"), value: yen(fmt, cfg.pricePerBlock) },
      ]
    }
    if (ctx.bono) {
      t.punch = ctx.bono.sealed
      t.bono = ctx.bono.freeNext ? m("ticket.bono.freeNext") : m("ticket.bono.missing", { n: BONO_BOXES - ctx.bono.sealed })
    }
    return t
  }

  // ── a stop is chosen ──────────────────────────────────────────────────────
  const withStop = (t: TicketModel) => {
    t.variant = "pay"
    t.code = stop.code
    t.starFor = stop.id
    t.showClose = true
    t.title = stop.name
    return t
  }

  if (ctx.phase === "travelling") {
    const t = withStop(blank("travelling", ctx))
    t.starFor = null
    t.showClose = false
    t.kicker = m("ticket.kickerTravelling")
    t.title = m("ticket.titleTravelling", { stop: stop.name })
    t.sub = m("ticket.subTravelling")
    t.paragraph = m("ticket.travellingBody")
    t.progress = true
    if (origin) t.route = routeOf(ctx, stop, origin, originName)
    t.meter = { tone: "run", label: m("ticket.meter.fare"), total: stop.price != null ? yen(fmt, stop.price) : "— ¥" }
    t.announce = m("announce.travelling", { stop: stop.name })
    return t
  }

  // No origin, or the fare model has not arrived: the stop is shown, nothing is priced.
  if (!origin || !cfg || stop.dist == null || stop.price == null) {
    const consulta = ctx.mode === "offline"
    const t = withStop(blank(consulta ? "consulta" : "locating", ctx))
    t.kicker = m(consulta ? "ticket.consulta.kickerTo" : "ticket.kickerTicketTo")
    t.sub = stop.region ?? null
    if (consulta) t.consulta = consultaOf(ctx, originName)
    t.pay = {
      label: m(consulta ? "ticket.pay.consulta" : "ticket.pay.locating"),
      disabled: true,
      armed: false,
      viaKeyboard: false,
      hint: m(consulta ? "ticket.consulta.hintNoPrice" : "ticket.hintLocating"),
    }
    t.meter = { tone: "idle", label: m("ticket.meter.total"), total: "— ¥" }
    return t
  }

  // The server's own price once it has answered; until then (or if it never does) the estimate
  // from the /config numbers. The charge is the server's either way: this is only what is shown.
  // A stale reading prices an estimate: the server's quote (and the Bonotaxi it counts) belongs to a
  // position the player may have left, so neither is shown.
  const q = ctx.stale ? null : ctx.quote
  const est = fareLines(stop.dist, cfg)
  const f = q
    ? { base: q.base - q.distanceFare, distanceFare: q.distanceFare, dist: q.distance, total: q.total, discount: q.discount }
    : { ...est, discount: 0 }
  const t = withStop(blank("payable", ctx))
  t.kicker = m("ticket.kickerTicketTo")
  t.sub = stop.region
    ? m("ticket.subRegion", { region: stop.region, dist: fmt(stop.dist), compass: m(`compass.${stop.compass}`) })
    : m("ticket.sub", { dist: fmt(stop.dist), compass: m(`compass.${stop.compass}`) })
  t.more = m("ticket.moreFare")
  t.route = routeOf(ctx, stop, origin, originName)
  t.meter = { tone: null, label: m("ticket.meter.total"), total: yen(fmt, f.total) }

  // Consulta: the fare measured from a chosen stop. It prices, it cannot be paid.
  if (ctx.mode === "offline") {
    t.state = "consulta"
    t.flags = { ...ALL_FALSE, consulta: true }
    t.kicker = m("ticket.consulta.kickerTo")
    t.consulta = consultaOf(ctx, originName)
    t.lines = [
      { label: m("ticket.lines.flag"), value: yen(fmt, f.base) },
      { label: m("ticket.lines.distanceFare", { dist: fmt(f.dist), price: yen(fmt, cfg.pricePerBlock) }), value: yen(fmt, f.distanceFare) },
    ]
    t.meter = { tone: null, label: m("ticket.meter.estimate"), total: yen(fmt, f.total) }
    t.pay = {
      label: m("ticket.pay.consulta"),
      disabled: true,
      armed: false,
      viaKeyboard: false,
      hint: originName ? m("ticket.consulta.hint", { stop: originName }) : null,
    }
    return t
  }

  if (stop.here) {
    t.state = "here"
    t.flags = { ...ALL_FALSE, here: true }
    t.paragraph = m("ticket.hereBody")
    t.route = null
    t.meter = { tone: "idle", label: m("ticket.meter.total"), total: yen(fmt, 0) }
    t.pay = { label: m("ticket.pay.here"), disabled: true, armed: false, viaKeyboard: false, hint: null }
    return t
  }

  t.lines = [
    { label: m("ticket.lines.flag"), value: yen(fmt, f.base) },
    { label: m("ticket.lines.distanceFare", { dist: fmt(f.dist), price: yen(fmt, cfg.pricePerBlock) }), value: yen(fmt, f.distanceFare) },
  ]
  if (f.discount > 0) t.lines.push({ label: m("ticket.lines.bonotaxi"), value: `−${yen(fmt, f.discount)}`, tone: "neg" })
  // Said only when the server has priced it: «sella la casilla K» needs its count, not a guess.
  const cap = cfg.bonotaxiCap
  if (q) t.bono = q.free ? m("ticket.bono.covers", { cap: yen(fmt, cap) }) : m("ticket.bono.seals", { n: q.sealed + 1 })
  const short = ctx.balance != null && f.total > ctx.balance

  // Inside a dungeon run the taxi will not take the player: say so before they pay, not after.
  if (ctx.inDungeonRun) {
    t.state = "dungeon"
    t.flags = { ...ALL_FALSE, dungeon: true }
    t.pay = { label: m("ticket.pay.dungeon"), disabled: true, armed: false, viaKeyboard: false, hint: null }
    t.bono = null
    t.aviso = { tone: "bad", title: m("ticket.avisoDungeon"), body: m("ticket.avisoDungeonBody"), link: null }
    return t
  }

  if (ctx.balance != null) {
    t.saldo = { before: yen(fmt, ctx.balance), after: short ? m("ticket.saldoShort") : yen(fmt, ctx.balance - f.total) }
  }

  if (short && ctx.balance != null) {
    t.state = "insufficient"
    t.flags = { ...ALL_FALSE, insufficient: true }
    t.pay = { label: m("ticket.pay.insufficient"), disabled: true, armed: false, viaKeyboard: false, hint: null }
    t.bono = null
    t.aviso = {
      tone: "bad",
      title: m("ticket.avisoShort", { missing: yen(fmt, f.total - ctx.balance) }),
      body: m("ticket.avisoShortBody"),
      link: { label: m("ticket.openStarbank"), href: STARBANK_HREF },
    }
    return t
  }

  if (ctx.stale) {
    t.aviso = { tone: null, title: m("ticket.avisoStale"), body: m("ticket.avisoStaleBody"), link: null }
  }

  if (ctx.armed) {
    t.state = "armed"
    t.flags = { ...ALL_FALSE, armed: true }
    t.pay = {
      label: f.total === 0 ? m("ticket.pay.confirmFree") : m("ticket.pay.confirm", { total: yen(fmt, f.total) }),
      disabled: false,
      armed: true,
      viaKeyboard: ctx.armViaKeyboard,
      hint: m(ctx.armViaKeyboard ? "ticket.hintArmedKeyboard" : "ticket.hintArmedPointer"),
    }
    t.announce = m("announce.armed", {
      total: yen(fmt, f.total),
      hint: m(ctx.armViaKeyboard ? "ticket.hintArmedKeyboard" : "ticket.hintArmedPointer"),
    })
    return t
  }

  t.pay = {
    label: f.total === 0 ? m("ticket.pay.free") : m("ticket.pay.go", { total: yen(fmt, f.total) }),
    disabled: false,
    armed: false,
    viaKeyboard: false,
    hint: m("ticket.hintGo"),
  }
  return t
}

function consultaOf(ctx: TicketCtx, originName: string | null): NonNullable<TicketModel["consulta"]> {
  return {
    now: m("ticket.consulta.now", { stop: originName ?? "—" }),
    options: ctx.origins.map((o) => ({ ...o, on: o.id === ctx.originId })),
  }
}

function routeOf(ctx: TicketCtx, stop: EnrichedStop, origin: Position, originName: string | null): NonNullable<TicketModel["route"]> {
  return {
    from: {
      title: ctx.mode === "offline" && originName ? m("ticket.routeFromStop", { stop: originName }) : m("ticket.routeYou"),
      sub: coords(ctx.fmt, origin),
    },
    to: { title: stop.name, sub: coords(ctx.fmt, stop) + (stop.region ? ` · ${stop.region}` : "") },
  }
}

/** The lamp in the header: is there service, and for whom. */
export interface LampModel {
  kind: "free" | "busy" | "stale" | "out"
  /** The key of its detail line under `lamp`. */
  sub: string
  /** Whole minutes since the last reading, for the stale lamp. */
  minutes?: number
}

export interface LampCtx {
  mode: TicketMode
  travelling: boolean
  inDungeonRun: boolean
  stale: boolean
  /** Age of the last good reading in ms; null before the first one. */
  ageMs: number | null
}

/** SIN SERVICIO, then OCUPADO (travelling, then dungeon), then POSICIÓN ANTIGUA, else LIBRE. */
export function lampOf(ctx: LampCtx): LampModel {
  if (ctx.mode === "offline") return { kind: "out", sub: "out.sub" }
  if (ctx.travelling) return { kind: "busy", sub: "busy.travelling" }
  if (ctx.inDungeonRun) return { kind: "busy", sub: "busy.dungeon" }
  if (ctx.stale) return { kind: "stale", sub: "stale.sub", minutes: Math.max(1, Math.floor((ctx.ageMs ?? 0) / 60_000)) }
  return { kind: "free", sub: ctx.mode === "game" ? "free.game" : "free.browser" }
}
