import type { Movement, RelatedLink, SBTransaction } from "../_types";
import { resolveCategory, type CategoryId } from "./categories";
import { displayName } from "./account";

const DAY = 86_400_000;
const SYSTEM_NAME = "Teras";

/** Receipt reference: "SB-" + the ledger id in base36, upper case. Stable and reversible. */
export function movementRef(id: number): string {
  return `SB-${Math.max(0, Math.trunc(id)).toString(36).toUpperCase()}`;
}

/**
 * The record a movement points at, read from the REAL reason strings the API writes
 * ("Wigglypop ORD-4B7C09EE — compra", "Pago de multa MUL-…: …", "Devolución de multa …",
 * "Subasta S-0008 · …" / "Subasta S-0008 — parcela …"; the older "Subasta SUB-… — parcela …" still matches). Null when the reason carries no code: nothing is guessed,
 * and a taxi trip never resolves (its reason has no trip id).
 */
export function relatedLink(reason: string | undefined | null): RelatedLink | null {
  const r = reason ?? "";
  const order = r.match(/\b(ORD-[A-Z0-9]+)\b/);
  if (order) return { kind: "order", code: order[1], href: "/smartrotom/wigglypop/compras" };
  const refund = r.match(/Devoluci[oó]n de multa\s+([A-Z]{2,4}-[A-Z0-9_-]+)/);
  if (refund) return { kind: "fineRefund", code: refund[1], href: `/smartrotom/gobierno/tramites?id=${refund[1]}` };
  const fine = r.match(/Pago de multa\s+([A-Z]{2,4}-[A-Z0-9_-]+)/);
  if (fine) return { kind: "fine", code: fine[1], href: `/smartrotom/gobierno/tramites?id=${fine[1]}` };
  // The ledger names the auction «S-0008»: its numeric id is that number, which the Subastas page takes as ?id=.
  const auctionNo = r.match(/Subasta\s+(S-(\d+))\b/);
  if (auctionNo) return { kind: "auction", code: auctionNo[1], href: `/smartrotom/gobierno/subastas?id=${Number(auctionNo[2])}` };
  const auction = r.match(/Subasta\s+([A-Z]{2,4}-[A-Z0-9_-]+)/);
  if (auction) return { kind: "auction", code: auction[1], href: "/smartrotom/gobierno/subastas" };
  return null;
}

/**
 * One ledger row from the signed-in player's side. `ownedIds` is the set of the player's
 * own account ids: both sides in it = an internal move (it never counts as money in or out).
 * The row's `fromOwned`/`toOwned` (server-side, archived accounts included) take precedence.
 * With neither flags nor a set (unknown) the row's own `isPayer` flag decides the direction.
 */
export function toMovement(tx: SBTransaction, ownedIds: ReadonlySet<number>): Movement {
  // The server's flags win: they count archived accounts, which the owned set hides.
  const fromOwned = tx.fromOwned ?? ownedIds.has(tx.from);
  const toOwned = tx.toOwned ?? ownedIds.has(tx.to);
  const internal = fromOwned && toOwned;
  const hasFlags = tx.fromOwned !== undefined || tx.toOwned !== undefined;
  const out = ownedIds.size === 0 && !hasFlags ? !!tx.isPayer : fromOwned;
  const accountId = out ? tx.from : tx.to;
  const accountName = displayName(out ? tx.fromName : tx.toName);
  const otherName = out ? tx.toName : tx.fromName;
  const otherType = out ? tx.toType : tx.fromType;
  const otherId = out ? tx.to : tx.from;
  const counterparty = displayName(tx.displayName || otherName) || SYSTEM_NAME;
  return {
    id: tx.id,
    ref: movementRef(tx.id),
    date: tx.date,
    amount: tx.amount,
    reason: tx.reason ?? "",
    type: tx.type,
    direction: out ? "out" : "in",
    internal,
    accountId,
    accountName,
    counterparty,
    counterpartyType: otherType,
    counterpartyAccountId: otherType === "MAIN" && otherId > 0 ? otherId : null,
    category: resolveCategory(tx).id,
    balanceAfter: out ? tx.fromBalance : tx.toBalance,
    relatedLink: relatedLink(tx.reason),
    raw: tx,
  };
}

/** Newest first, ties by id (stable). */
export function sortNewestFirst(list: readonly Movement[]): Movement[] {
  return [...list].sort((a, b) => {
    const d = +new Date(b.date) - +new Date(a.date);
    return d !== 0 ? d : b.id - a.id;
  });
}

export type PeriodFilter =
  | { kind: "days"; days: 7 | 30 | 90 }
  | { kind: "all" }
  | { kind: "range"; from?: string; to?: string };

export interface MovementFilters {
  period: PeriodFilter;
  direction: "all" | "in" | "out";
  /** Own account id, or "all". */
  account: number | "all";
  category: CategoryId | "all";
  q: string;
}

export const DEFAULT_FILTERS: MovementFilters = {
  period: { kind: "days", days: 30 },
  direction: "all",
  account: "all",
  category: "all",
  q: "",
};

export function hasActiveFilters(f: MovementFilters): boolean {
  return (
    f.period.kind !== "days" || f.period.days !== 30 ||
    f.direction !== "all" || f.account !== "all" || f.category !== "all" || f.q.trim() !== ""
  );
}

/** [from, to) in ms for a period, `null` ends are open. "range" dates are whole local days. */
export function periodBounds(p: PeriodFilter, now: number): { from: number | null; to: number | null } {
  if (p.kind === "all") return { from: null, to: null };
  if (p.kind === "days") return { from: now - p.days * DAY, to: null };
  const from = p.from ? new Date(`${p.from}T00:00:00`).getTime() : null;
  const to = p.to ? new Date(`${p.to}T00:00:00`).getTime() + DAY : null;
  return { from: from != null && !isNaN(from) ? from : null, to: to != null && !isNaN(to) ? to : null };
}

/** Filters the in-memory set. Internal moves stay in the list (the player did them) —
 *  only the sums skip them. "Entradas"/"Salidas" match the row's direction. */
export function filterMovements(list: readonly Movement[], f: MovementFilters, now: number = Date.now()): Movement[] {
  const { from, to } = periodBounds(f.period, now);
  const q = f.q.trim().toLowerCase();
  return list.filter((m) => {
    const ts = +new Date(m.date);
    if (from != null && ts < from) return false;
    if (to != null && ts >= to) return false;
    if (f.direction !== "all" && m.direction !== f.direction) return false;
    if (f.account !== "all" && m.raw.from !== f.account && m.raw.to !== f.account) return false;
    if (f.category !== "all" && m.category !== f.category) return false;
    if (q) {
      const hay = `${m.reason} ${m.counterparty} ${m.accountName} ${m.amount}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export interface Page<T> { items: T[]; page: number; pages: number; total: number }

/** 0-based page of a list; out-of-range pages clamp. */
export function pageOf<T>(list: readonly T[], page: number, size = 20): Page<T> {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.min(Math.max(0, Math.trunc(page) || 0), pages - 1);
  return { items: list.slice(p * size, p * size + size), page: p, pages, total: list.length };
}

export interface Recent { name: string; accountId: number }

/** Up to `limit` distinct players the signed-in player paid, most recent first. */
export function recentsFrom(list: readonly Movement[], limit = 4): Recent[] {
  const seen = new Set<number>();
  const out: Recent[] = [];
  for (const m of sortNewestFirst(list)) {
    if (m.direction !== "out" || m.internal || m.type !== "TRANSFERENCIA") continue;
    const id = m.counterpartyAccountId;
    if (id == null || seen.has(id)) continue;
    seen.add(id);
    out.push({ name: m.counterparty, accountId: id });
    if (out.length >= limit) break;
  }
  return out;
}

/** Is "Repetir pago" offered: an outgoing transfer to another player's main account. */
export function canRepeat(m: Movement): boolean {
  return m.direction === "out" && !m.internal && m.type === "TRANSFERENCIA" && m.counterpartyAccountId != null;
}

/** Query params for `/enviar` that rebuild the same payment (recipient by name, as the picker searches). */
export function repeatPaymentParams(m: Movement): Record<string, string> {
  return {
    modo: "enviar",
    para: m.counterparty,
    importe: String(m.amount),
    concepto: m.reason,
    de: String(m.accountId),
  };
}
