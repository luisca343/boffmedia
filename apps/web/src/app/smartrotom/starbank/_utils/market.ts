/**
 * Wigglypop orders as the player's money sees them. GET wigglypop/orders/user/:uuid returns
 * both the orders they BOUGHT (buyer = them) and the ones they SOLD (one of the lines is theirs).
 *   En depósito = money the buyer already paid that sits in escrow (status escrow | transferido)
 *   Por cobrar  = the seller's own lines not yet paid out (settleTxId null) on a live order
 */

export interface MarketPerson { uuid: string; username?: string | null }

export interface MarketLine {
  id: number;
  seller: MarketPerson;
  lineTotal: number;
  /** pendiente → transferido → confirmado (manual custody) */
  deliveryStatus: string;
  settleTxId: number | null;
  title?: string;
  listing?: { title?: string } | null;
}

export interface MarketOrder {
  id: number;
  code: string;
  buyer: MarketPerson;
  total: number;
  /** escrow → transferido → completado, or cancelado */
  status: string;
  lines: MarketLine[];
}

const DEAD = new Set(["cancelado", "completado"]);
const HELD = new Set(["escrow", "transferido"]);

export type MarketStateKey =
  | "compraEsperando"   // buyer: paid, waiting for the in-game delivery
  | "compraEntregado"   // buyer: delivered, waiting for confirmation
  | "ventaPorEntregar"  // seller: you still have to hand it over in game
  | "ventaEntregado";   // seller: handed over, waiting for the release

export interface MarketItem {
  key: string;
  orderId: number;
  code: string;
  role: "compra" | "venta";
  title: string;
  /** Extra lines beyond the first ("y N más"). */
  more: number;
  counterparty: string;
  amount: number;
  state: MarketStateKey;
}

export interface Market {
  compras: MarketOrder[];
  ventas: MarketOrder[];
  /** Active items (compras first, then ventas), newest order first as given. */
  items: MarketItem[];
  /** Buyer's money held in escrow. */
  enDeposito: number;
  enDepositoCount: number;
  /** Seller's own unpaid lines. */
  porCobrar: number;
  porCobrarCount: number;
}

const lineTitle = (l: MarketLine | undefined, fallback: string) => l?.listing?.title ?? l?.title ?? fallback;

/** Splits the player's orders into compras/ventas and computes the two strip figures. */
export function buildMarket(orders: readonly MarketOrder[] | undefined, myUuid: string | null | undefined): Market {
  const empty: Market = { compras: [], ventas: [], items: [], enDeposito: 0, enDepositoCount: 0, porCobrar: 0, porCobrarCount: 0 };
  if (!orders || !myUuid) return empty;
  const compras: MarketOrder[] = [];
  const ventas: MarketOrder[] = [];
  for (const o of orders) {
    if (o.buyer?.uuid === myUuid) compras.push(o);
    else if (o.lines?.some((l) => l.seller?.uuid === myUuid)) ventas.push(o);
  }

  const items: MarketItem[] = [];
  let enDeposito = 0;
  let enDepositoCount = 0;
  for (const o of compras) {
    if (!HELD.has(o.status)) continue;
    enDeposito += o.total;
    enDepositoCount++;
    items.push({
      key: `c${o.id}`,
      orderId: o.id,
      code: o.code,
      role: "compra",
      title: lineTitle(o.lines[0], o.code),
      more: Math.max(0, o.lines.length - 1),
      counterparty: o.lines[0]?.seller?.username ?? "",
      amount: o.total,
      state: o.status === "transferido" ? "compraEntregado" : "compraEsperando",
    });
  }

  let porCobrar = 0;
  let porCobrarCount = 0;
  for (const o of ventas) {
    if (DEAD.has(o.status)) continue;
    const mine = o.lines.filter((l) => l.seller?.uuid === myUuid);
    const due = mine.filter((l) => l.settleTxId == null);
    if (due.length === 0) continue;
    const amount = due.reduce((s, l) => s + l.lineTotal, 0);
    porCobrar += amount;
    porCobrarCount++;
    items.push({
      key: `v${o.id}`,
      orderId: o.id,
      code: o.code,
      role: "venta",
      title: lineTitle(due[0], o.code),
      more: Math.max(0, due.length - 1),
      counterparty: o.buyer?.username ?? "",
      amount,
      state: due.some((l) => l.deliveryStatus === "pendiente") ? "ventaPorEntregar" : "ventaEntregado",
    });
  }

  return { compras, ventas, items, enDeposito, enDepositoCount, porCobrar, porCobrarCount };
}
