import type {
  WpAnyDeal,
  WpBidDeal,
  WpDeal,
  WpDealAction,
  WpDealFilter,
  WpDealGroup,
  WpDealState,
  WpDealStep,
  WpDealTurn,
  WpMyBid,
  WpOffer,
  WpOfferAction,
  WpOfferDeal,
  WpOfferDealState,
  WpOrder,
  WpOrderLine,
  WpSeller,
  WpTrade,
  WpTradeAction,
  WpTradeDeal,
  WpTradeDealState,
} from "../_types/market.types"

/**
 * Tratos' deal model. Pure: an order goes in, a `WpDeal` (what the viewer sees: whose
 * turn it is, which of three steps it stands on, which buttons are legal) comes out.
 * The state machine it mirrors is the server's (`order-transitions.ts`): the buttons
 * offered here are exactly the transitions the API will accept for that actor, so the
 * UI never offers a click the server refuses.
 *
 *   escrow      buyer: cancel                       seller: «Ya lo he entregado», cancel
 *   transferido buyer: confirm, «No lo he recibido» seller: «Abrir incidencia»
 *   revision    nobody, until a WINGULL2_ADMIN resolves the incident
 *   completado / cancelado: history
 *
 * Cancel is NOT offered from `transferido`: the seller may already have handed the goods
 * over, so only the buyer's confirmation or an admin ruling can end it.
 */

const GROUP_BY_TURN: Record<WpDealTurn, WpDealGroup> = {
  me: "te-toca",
  wait: "en-espera",
  done: "terminados",
}

export const DEAL_GROUPS: readonly WpDealGroup[] = ["te-toca", "en-espera", "terminados"]

function stateOf(status: WpOrder["status"]): WpDealState {
  if (status === "reembolsado") return "cancelado"
  return status
}

/** Which of the three steps (Pagado · Entrega · Recibido) the deal stands on; 3 = all done, -1 = off-ramp. */
function stepAtFor(state: WpDealState): number {
  switch (state) {
    case "escrow":
      return 1
    case "transferido":
    case "revision":
      return 2
    case "completado":
      return 3
    default:
      return -1
  }
}

const STEP_KEYS: WpDealStep["key"][] = ["paid", "delivery", "received"]

function buildSteps(state: WpDealState, at: number): WpDealStep[] {
  return STEP_KEYS.map((key, i) => {
    let status: WpDealStep["status"] = "todo"
    if (at === -1) status = i === 0 ? "done" : "todo"
    else if (i < at) status = "done"
    else if (i === at) status = state === "revision" ? "bad" : "now"
    return { key, status }
  })
}

function incidentOpen(order: WpOrder): boolean {
  return !!order.incident && !order.incident.resolution
}

function turnFor(side: WpDeal["side"], state: WpDealState, order: WpOrder, auto: boolean): WpDealTurn {
  if (state === "completado" || state === "cancelado") return "done"
  if (side === "admin") return state === "revision" && incidentOpen(order) ? "me" : "wait"
  if (state === "revision") return "wait"
  // Automatic custody: the server hands the goods over, so nobody has a turn until it finishes.
  if (auto) return "wait"
  if (side === "buyer") return state === "transferido" ? "me" : "wait"
  return state === "escrow" ? "me" : "wait"
}

function actionsFor(
  side: WpDeal["side"],
  state: WpDealState,
  order: WpOrder,
  auto: boolean,
): WpDealAction[] {
  if (side === "admin") {
    return state === "revision" && incidentOpen(order) ? ["resolveRelease", "resolveRefund"] : []
  }
  if (side === "buyer") {
    if (state === "escrow") return ["cancelOrder"]
    // Automatic custody: no «Confirmar recepción», the saga releases the payment itself.
    if (state === "transferido") return auto ? ["openIncident"] : ["confirmReceipt", "openIncident"]
    return []
  }
  // Automatic custody: no «Ya lo he entregado»; the server takes the goods from the seller.
  if (state === "escrow") return auto ? ["cancelOrder"] : ["markDelivered", "cancelOrder"]
  if (state === "transferido") return ["openIncident"]
  return []
}

function chipFor(turn: WpDealTurn, state: WpDealState): Pick<WpDeal, "chip" | "chipKey"> {
  if (state === "revision") return { chip: "bad", chipKey: "incidencia" }
  if (state === "completado") return { chip: "ok", chipKey: "completado" }
  if (state === "cancelado") return { chip: "plain", chipKey: "cancelado" }
  if (turn === "me") return { chip: "acc", chipKey: "toca" }
  return { chip: "plain", chipKey: "espera" }
}

/**
 * The deal an order is for `me`. `null` when `me` is neither the buyer nor a line seller
 * and is not an admin either (the server would have 404'd it; this keeps a stray cache
 * entry from rendering as someone else's deal).
 */
export function dealFromOrder(
  order: WpOrder,
  me: string | null,
  opts: { admin?: boolean; custody?: "mano" | "auto" } = {},
): WpDeal | null {
  const isBuyer = !!me && order.buyer.uuid === me
  const mySellerLines = order.lines.filter((l) => !!me && l.seller.uuid === me)
  const side: WpDeal["side"] | null = isBuyer
    ? "buyer"
    : mySellerLines.length > 0
      ? "seller"
      : opts.admin
        ? "admin"
        : null
  if (!side) return null

  const state = stateOf(order.status)
  const at = stepAtFor(state)
  const auto = opts.custody === "auto"
  const turn = turnFor(side, state, order, auto)
  const counterpartSeller = order.lines[0]?.seller
  const counterpart =
    side === "seller"
      ? { uuid: order.buyer.uuid, name: order.buyer.username }
      : { uuid: counterpartSeller?.uuid ?? "", name: counterpartSeller?.username ?? "" }

  return {
    ref: dealRef({ type: "order", id: order.id }),
    kind: side === "seller" ? "venta" : "compra",
    state,
    turn,
    group: GROUP_BY_TURN[turn],
    side,
    counterpart,
    steps: buildSteps(state, at),
    stepAt: at,
    ...chipFor(turn, state),
    actions: actionsFor(side, state, order, auto),
    order,
    amount:
      side === "seller" ? mySellerLines.reduce((sum, l) => sum + l.lineTotal, 0) : order.total,
    createdAt: order.createdAt,
    auto,
  }
}

/**
 * A Lote line (kind `bundle`: several Pokémon bought as one). It is one order line and one
 * delivery: the seller hands over every member, the buyer confirms once, and an incident
 * covers the whole lot. `null` for a Pokémon or an item.
 */
export function lotOfLine(line: Pick<WpOrderLine, "kind" | "title" | "mons">): { title: string; count: number } | null {
  return line.kind === "bundle" ? { title: line.title, count: line.mons.length } : null
}

/** The Lote an order is about (its first lot line), or `null` when it holds none. */
export function lotOfOrder(order: Pick<WpOrder, "lines">): { title: string; count: number } | null {
  for (const line of order.lines) {
    const lot = lotOfLine(line)
    if (lot) return lot
  }
  return null
}

/**
 * Sellers of a completed order the viewer, as its buyer, has not reviewed yet: one «Valorar»
 * each (a multi-seller order offers one review per seller). Reviews exist for purchases only.
 */
export function reviewableSellers(deal: WpDeal): WpSeller[] {
  if (deal.side !== "buyer" || deal.state !== "completado") return []
  const seen = new Set<string>(deal.order.reviewedSellers)
  const out: WpSeller[] = []
  for (const line of deal.order.lines) {
    if (!line.seller.uuid || seen.has(line.seller.uuid)) continue
    seen.add(line.seller.uuid)
    out.push(line.seller)
  }
  return out
}

/** The numeric id inside a ref (`7`, `of7`, `b7`, `t7`), the tie-break between deals of the same instant. */
function idOf(d: WpAnyDeal): number {
  return parseDealRef(d.ref)?.id ?? 0
}

const byNewest = (a: WpAnyDeal, b: WpAnyDeal) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : idOf(b) - idOf(a)

export interface WpDealGroups {
  /** Always the three groups, in display order; the view hides the empty ones. */
  groups: Array<{ id: WpDealGroup; deals: WpAnyDeal[] }>
  /** Per filter chip, over ALL deals (the chip shows how many it would reveal). */
  counts: Record<WpDealFilter, number>
  /** Deals waiting on the viewer: the badge on the nav's «Tratos». */
  mine: number
}

const FILTER_MATCH: Record<WpDealFilter, (d: WpAnyDeal) => boolean> = {
  todo: () => true,
  compras: (d) => d.kind === "compra",
  ventas: (d) => d.kind === "venta",
  ofertas: (d) => d.kind === "oferta-in" || d.kind === "oferta-out",
  cambios: (d) => d.kind === "cambio-in" || d.kind === "cambio-out",
  pujas: (d) => d.kind === "puja",
}

/** Filter, group by turn, newest first inside each group. */
export function groupDeals(deals: WpAnyDeal[], filter: WpDealFilter = "todo"): WpDealGroups {
  const counts: Record<WpDealFilter, number> = {
    todo: deals.length,
    compras: deals.filter(FILTER_MATCH.compras).length,
    ventas: deals.filter(FILTER_MATCH.ventas).length,
    ofertas: deals.filter(FILTER_MATCH.ofertas).length,
    cambios: deals.filter(FILTER_MATCH.cambios).length,
    pujas: deals.filter(FILTER_MATCH.pujas).length,
  }
  const shown = deals.filter(FILTER_MATCH[filter])
  return {
    groups: DEAL_GROUPS.map((id) => ({
      id,
      deals: shown.filter((d) => d.group === id).sort(byNewest),
    })),
    counts,
    mine: deals.filter((d) => d.turn === "me").length,
  }
}

/** Narrow a listed deal to one backed by an order (the three-step escrow line). */
export function isOrderDeal(d: WpAnyDeal): d is WpDeal {
  return "order" in d
}

/** Narrow a listed deal to a trade (a Pokémon-for-Pokémon swap, no money). */
export function isTradeDeal(d: WpAnyDeal): d is WpTradeDeal {
  return "trade" in d
}

// ── offers and bids ──────────────────────────────────────────────────────────

const OFFER_LIVE: ReadonlyArray<WpOffer["status"]> = ["pendiente", "contraoferta"]

/** Whole hours until `iso` (at least 1 while it is still in the future), or `null` when there is no deadline or it passed. */
export function hoursLeft(iso: string | null | undefined, now: number = Date.now()): number | null {
  if (!iso) return null
  const ms = Date.parse(iso) - now
  if (!Number.isFinite(ms) || ms <= 0) return null
  return Math.max(1, Math.ceil(ms / 3_600_000))
}

/**
 * An offer as the viewer's deal. The state is the server's, except that a live offer
 * (`pendiente` / `contraoferta`) past its `expiresAt` already reads «caducada»: the server
 * writes that on its first touch, but a cached list may be older than the deadline.
 *
 *   seller  pendiente -> Te toca: Aceptar · Contraofertar · Rechazar
 *           contraoferta -> waits for the buyer (the seller cannot take it back)
 *   buyer   pendiente -> waits: Retirar
 *           contraoferta -> Te toca: Aceptar el precio de la contra · Rechazar (POST reject)
 *
 * `null` when the viewer is neither the buyer nor the listing's seller.
 */
export function dealFromOffer(
  offer: WpOffer,
  me: string | null,
  now: number = Date.now(),
): WpOfferDeal | null {
  const isBuyer = !!me && offer.buyerUuid === me
  const isSeller = !isBuyer && !!me && !!offer.sellerUuid && offer.sellerUuid === me
  if (!isBuyer && !isSeller) return null

  const lapsed =
    OFFER_LIVE.includes(offer.status) &&
    !!offer.expiresAt &&
    Number.isFinite(Date.parse(offer.expiresAt)) &&
    Date.parse(offer.expiresAt) <= now
  const state: WpOfferDealState = lapsed
    ? "caducada"
    : offer.status === "contraoferta"
      ? "contra"
      : offer.status

  let turn: WpDealTurn = "wait"
  let actions: WpOfferAction[] = []
  if (state === "pendiente") {
    if (isSeller) {
      turn = "me"
      actions = ["accept", "counter", "reject"]
    } else actions = ["withdraw"]
  } else if (state === "contra") {
    if (isBuyer) {
      turn = "me"
      actions = ["acceptCounter", "declineCounter"]
    }
  } else turn = "done"

  const chip: Pick<WpOfferDeal, "chip" | "chipKey"> =
    turn === "me"
      ? { chip: "acc", chipKey: "toca" }
      : turn === "wait"
        ? { chip: "plain", chipKey: "espera" }
        : state === "aceptada"
          ? { chip: "ok", chipKey: "aceptada" }
          : { chip: "plain", chipKey: state as "rechazada" | "retirada" | "caducada" }

  return {
    ref: dealRef({ type: "offer", id: offer.id }),
    kind: isSeller ? "oferta-in" : "oferta-out",
    state,
    turn,
    group: GROUP_BY_TURN[turn],
    side: isSeller ? "seller" : "buyer",
    counterpart: isSeller
      ? { uuid: offer.buyerUuid, name: offer.buyerName }
      : { uuid: offer.sellerUuid, name: offer.sellerName },
    ...chip,
    actions,
    offer,
    listing: offer.listing,
    amount: state === "contra" && offer.counterAmount ? offer.counterAmount : offer.amount,
    createdAt: offer.counteredAt ?? offer.createdAt,
  }
}

/**
 * The viewer's standing in an auction (one row per auction, their top bid).
 *   still running, outbid      -> Te toca: Pujar de nuevo
 *   still running, on top      -> Vas ganando (waits)
 *   over, on top, sold         -> Ganada: the order exists and lists on its own
 *   over, outbid or cancelled  -> Perdida: nothing was charged
 *   over but not closed yet    -> still Vas ganando until the closer runs
 * A bid is never charged until the auction closes, so there is nothing to cancel.
 */
export function dealFromBid(bid: WpMyBid, now: number = Date.now()): WpBidDeal {
  const running =
    bid.status === "activo" && (!bid.endsAt || Date.parse(bid.endsAt) > now)
  const sold = bid.status === "vendido" || bid.status === "reservado"
  let state: WpBidDeal["state"]
  let turn: WpDealTurn
  if (running) {
    state = bid.outbid ? "superada" : "ganando"
    turn = bid.outbid ? "me" : "wait"
  } else if (bid.outbid || (!sold && bid.status !== "activo")) {
    state = "perdida"
    turn = "done"
  } else if (sold) {
    state = "ganada"
    turn = "done"
  } else {
    // Past endsAt but the closer has not run yet: still «Vas ganando», not yet an order.
    state = "ganando"
    turn = "wait"
  }
  const chip: Pick<WpBidDeal, "chip" | "chipKey"> =
    state === "superada"
      ? { chip: "acc", chipKey: "toca" }
      : state === "ganando"
        ? { chip: "ok", chipKey: "ganando" }
        : state === "ganada"
          ? { chip: "ok", chipKey: "ganada" }
          : { chip: "plain", chipKey: "perdida" }
  const seller = bid.listing?.seller
  return {
    ref: dealRef({ type: "bid", id: bid.listingId }),
    kind: "puja",
    state,
    turn,
    group: GROUP_BY_TURN[turn],
    side: "buyer",
    counterpart: { uuid: seller?.uuid ?? "", name: seller?.username ?? "" },
    ...chip,
    actions: state === "superada" ? ["rebid"] : [],
    bid,
    listing: bid.listing,
    amount: bid.amount,
    createdAt: bid.createdAt,
  }
}

// ── trades ───────────────────────────────────────────────────────────────────

const TRADE_STATE: Record<WpTrade["status"], WpTradeDealState> = {
  pendiente: "pendiente",
  aceptada: "acordado",
  revision: "revision",
  completada: "completado",
  rechazada: "rechazada",
  retirada: "retirada",
  cancelada: "cancelado",
}

const TRADE_STEP_KEYS: WpDealStep["key"][] = ["proposal", "agreed", "swap"]

function tradeSteps(state: WpTradeDealState): { steps: WpDealStep[]; at: number } {
  const at =
    state === "pendiente" ? 1 : state === "acordado" || state === "revision" ? 2 : state === "completado" ? 3 : -1
  const steps = TRADE_STEP_KEYS.map((key, i): WpDealStep => {
    let status: WpDealStep["status"] = "todo"
    if (at === -1) status = i === 0 ? "done" : "todo"
    else if (i < at) status = "done"
    else if (i === at) status = state === "revision" ? "bad" : "now"
    return { key, status }
  })
  return { steps, at }
}

/**
 * A trade as the viewer's deal. Mirrors the server's rules (D31):
 *
 *   pendiente  owner: Aceptar · Rechazar          proposer: Retirar (the cancel route)
 *   acordado   each side: «Yo he entregado» (once), then «Confirmar recepción» once the OTHER side
 *              has delivered; «Abrir incidencia» as soon as anything was delivered; «Cancelar» only
 *              while nobody has delivered. Both confirmed -> completada (the server decides).
 *   revision   waits for a WINGULL2_ADMIN: complete the trade on paper or cancel it
 *
 * The viewer's turn is: owner on a pending proposal; on an agreed trade, whoever still owes a handover
 * or a confirmation. `null` when the viewer is neither party nor an admin.
 */
export function dealFromTrade(
  trade: WpTrade,
  me: string | null,
  opts: { admin?: boolean } = {},
): WpTradeDeal | null {
  const isProposer = !!me && trade.proposer.uuid === me
  const isOwner = !isProposer && !!me && !!trade.owner.uuid && trade.owner.uuid === me
  const side: WpTradeDeal["side"] | null = isProposer ? "proposer" : isOwner ? "owner" : opts.admin ? "admin" : null
  if (!side) return null

  const state = TRADE_STATE[trade.status] ?? "cancelado"
  const proposerView = side !== "owner"
  const mine = {
    delivered: !!(proposerView ? trade.proposerDeliveredAt : trade.ownerDeliveredAt),
    confirmed: !!(proposerView ? trade.proposerConfirmedAt : trade.ownerConfirmedAt),
  }
  const theirs = {
    delivered: !!(proposerView ? trade.ownerDeliveredAt : trade.proposerDeliveredAt),
    confirmed: !!(proposerView ? trade.ownerConfirmedAt : trade.proposerConfirmedAt),
  }
  const incidentOpen = !!trade.incident && !trade.incident.resolution

  let turn: WpDealTurn = "wait"
  let actions: WpTradeAction[] = []
  if (state === "completado" || state === "cancelado" || state === "rechazada" || state === "retirada") {
    turn = "done"
  } else if (side === "admin") {
    if (state === "revision" && incidentOpen) {
      turn = "me"
      actions = ["resolveComplete", "resolveCancel"]
    }
  } else if (state === "pendiente") {
    if (side === "owner") {
      turn = "me"
      actions = ["accept", "reject"]
    } else actions = ["withdraw"]
  } else if (state === "acordado") {
    const canConfirm = theirs.delivered && !mine.confirmed
    if (!mine.delivered) actions.push("markDelivered")
    if (canConfirm) actions.push("confirmReceipt")
    if (mine.delivered || theirs.delivered) actions.push("openIncident")
    else actions.push("cancelTrade")
    turn = !mine.delivered || canConfirm ? "me" : "wait"
  }

  const chip: Pick<WpTradeDeal, "chip" | "chipKey"> =
    state === "revision"
      ? { chip: "bad", chipKey: "incidencia" }
      : state === "completado"
        ? { chip: "ok", chipKey: "completado" }
        : state === "cancelado"
          ? { chip: "plain", chipKey: "cancelado" }
          : state === "rechazada" || state === "retirada"
            ? { chip: "plain", chipKey: state }
            : turn === "me"
              ? { chip: "acc", chipKey: "toca" }
              : { chip: "plain", chipKey: "espera" }

  const { steps, at } = tradeSteps(state)
  const other = side === "owner" ? trade.proposer : trade.owner
  return {
    ref: dealRef({ type: "trade", id: trade.id }),
    kind: side === "owner" ? "cambio-in" : "cambio-out",
    state,
    turn,
    group: GROUP_BY_TURN[turn],
    side,
    counterpart: { uuid: other.uuid, name: other.username },
    steps,
    stepAt: at,
    ...chip,
    actions,
    mine,
    theirs,
    trade,
    listing: trade.listing,
    amount: 0,
    createdAt: trade.createdAt,
  }
}

// ── deal refs (`?trato=`) ────────────────────────────────────────────────────

export type WpDealRef =
  | { type: "order"; id: number }
  | { type: "offer"; id: number }
  | { type: "bid"; id: number }
  | { type: "trade"; id: number }

/** Orders are the plain id; offers `of<id>`, bids `b<listingId>`, trades `t<id>` (notification links use the same). */
export function dealRef(ref: WpDealRef): string {
  switch (ref.type) {
    case "order":
      return String(ref.id)
    case "offer":
      return `of${ref.id}`
    case "bid":
      return `b${ref.id}`
    case "trade":
      return `t${ref.id}`
  }
}

export function parseDealRef(raw: string | null | undefined): WpDealRef | null {
  if (!raw) return null
  const m = /^(of|b|t)?(\d{1,9})$/.exec(raw.trim())
  if (!m) return null
  const id = Number(m[2])
  if (!Number.isSafeInteger(id) || id <= 0) return null
  if (!m[1]) return { type: "order", id }
  return { type: m[1] === "of" ? "offer" : m[1] === "b" ? "bid" : "trade", id }
}
