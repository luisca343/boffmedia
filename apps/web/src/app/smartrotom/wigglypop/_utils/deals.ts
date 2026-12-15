import type {
  WpDeal,
  WpDealAction,
  WpDealFilter,
  WpDealGroup,
  WpDealState,
  WpDealStep,
  WpDealTurn,
  WpOrder,
  WpSeller,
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
 *   revision    nobody, until a ROTOM_ADMIN resolves the incident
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

function turnFor(side: WpDeal["side"], state: WpDealState, order: WpOrder): WpDealTurn {
  if (state === "completado" || state === "cancelado") return "done"
  if (side === "admin") return state === "revision" && incidentOpen(order) ? "me" : "wait"
  if (state === "revision") return "wait"
  if (side === "buyer") return state === "transferido" ? "me" : "wait"
  return state === "escrow" ? "me" : "wait"
}

function actionsFor(
  side: WpDeal["side"],
  state: WpDealState,
  order: WpOrder,
): WpDealAction[] {
  if (side === "admin") {
    return state === "revision" && incidentOpen(order) ? ["resolveRelease", "resolveRefund"] : []
  }
  if (side === "buyer") {
    if (state === "escrow") return ["cancelOrder"]
    if (state === "transferido") return ["confirmReceipt", "openIncident"]
    return []
  }
  if (state === "escrow") return ["markDelivered", "cancelOrder"]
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
  opts: { admin?: boolean } = {},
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
  const turn = turnFor(side, state, order)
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
    actions: actionsFor(side, state, order),
    order,
    amount:
      side === "seller" ? mySellerLines.reduce((sum, l) => sum + l.lineTotal, 0) : order.total,
    createdAt: order.createdAt,
  }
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

const byNewest = (a: WpDeal, b: WpDeal) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.order.id - a.order.id

export interface WpDealGroups {
  /** Always the three groups, in display order; the view hides the empty ones. */
  groups: Array<{ id: WpDealGroup; deals: WpDeal[] }>
  /** Per filter chip, over ALL deals (the chip shows how many it would reveal). */
  counts: Record<WpDealFilter, number>
  /** Deals waiting on the viewer: the badge on the nav's «Tratos». */
  mine: number
}

/** Filter, group by turn, newest first inside each group. */
export function groupDeals(deals: WpDeal[], filter: WpDealFilter = "todo"): WpDealGroups {
  const counts: Record<WpDealFilter, number> = {
    todo: deals.length,
    compras: deals.filter((d) => d.kind === "compra").length,
    ventas: deals.filter((d) => d.kind === "venta").length,
  }
  const shown = deals.filter(
    (d) => filter === "todo" || (filter === "compras" ? d.kind === "compra" : d.kind === "venta"),
  )
  return {
    groups: DEAL_GROUPS.map((id) => ({
      id,
      deals: shown.filter((d) => d.group === id).sort(byNewest),
    })),
    counts,
    mine: deals.filter((d) => d.turn === "me").length,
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
