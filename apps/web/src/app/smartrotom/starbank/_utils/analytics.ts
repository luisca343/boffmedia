import type { Movement, SBTransaction } from "../_types";
import { balanceAfter, isOutgoing } from "./account";
import { CATEGORIES, resolveCategory, type CategoryId } from "./categories";

const DAY = 86_400_000;

export function withinDays(transactions: SBTransaction[] = [], days: number): SBTransaction[] {
  if (days >= 9999) return transactions;
  const cutoff = Date.now() - days * DAY;
  return transactions.filter((t) => new Date(t.date).getTime() >= cutoff);
}

export function income(transactions: SBTransaction[] = [], accountId: number): number {
  return transactions.reduce((s, t) => (isOutgoing(t, accountId) ? s : s + t.amount), 0);
}

export function expense(transactions: SBTransaction[] = [], accountId: number): number {
  return transactions.reduce((s, t) => (isOutgoing(t, accountId) ? s + t.amount : s), 0);
}

export function savingsRate(transactions: SBTransaction[] = [], accountId: number): number {
  const inc = income(transactions, accountId);
  if (inc <= 0) return 0;
  return ((inc - expense(transactions, accountId)) / inc) * 100;
}

export function largestExpense(transactions: SBTransaction[] = [], accountId: number): number {
  return transactions.reduce((m, t) => (isOutgoing(t, accountId) && t.amount > m ? t.amount : m), 0);
}

export interface BalancePoint { date: string; balance: number; day: number }

/** Chronological running-balance series (oldest → newest) from the account's
 *  perspective, using the real per-transaction balances. */
export function balanceSeries(transactions: SBTransaction[] = [], accountId: number): BalancePoint[] {
  const chrono = [...transactions].sort((a, b) => +new Date(a.date) - +new Date(b.date));
  const now = Date.now();
  return chrono.map((t) => ({
    date: t.date,
    balance: balanceAfter(t, accountId),
    day: Math.max(0, Math.round((now - new Date(t.date).getTime()) / DAY)),
  }));
}

export interface CategorySlice { id: CategoryId; label: string; hex: string; value: number }

/** Expense totals grouped by derived category (desc), for the donut. */
export function expenseByCategory(transactions: SBTransaction[] = [], accountId: number): CategorySlice[] {
  const acc = new Map<CategoryId, number>();
  for (const t of transactions) {
    if (!isOutgoing(t, accountId)) continue;
    const cat = resolveCategory(t);
    acc.set(cat.id, (acc.get(cat.id) ?? 0) + t.amount);
  }
  return [...acc.entries()]
    .map(([id, value]) => ({ id, value, hex: CATEGORIES[id].hex, label: CATEGORIES[id].label }))
    .sort((a, b) => b.value - a.value);
}

export interface WeekBar { label: string; income: number; expense: number }

/** Income vs expense for the last `weeks` calendar weeks (oldest → newest). */
export function weeklyIncomeExpense(transactions: SBTransaction[] = [], accountId: number, weeks = 4): WeekBar[] {
  const out: WeekBar[] = [];
  const now = Date.now();
  for (let w = weeks - 1; w >= 0; w--) {
    const end = now - w * 7 * DAY;
    const start = end - 7 * DAY;
    const slice = transactions.filter((t) => {
      const ts = new Date(t.date).getTime();
      return ts >= start && ts < end;
    });
    out.push({
      label: `S${weeks - w}`,
      income: income(slice, accountId),
      expense: expense(slice, accountId),
    });
  }
  return out;
}

/** Percentage delta of a metric between the current and previous window of
 *  `days`. Returns `null` when there isn't enough history to be meaningful. */
export function periodDelta(
  transactions: SBTransaction[] = [],
  accountId: number,
  days: number,
  metric: (txs: SBTransaction[], id: number) => number,
): number | null {
  const now = Date.now();
  const curr = transactions.filter((t) => now - +new Date(t.date) < days * DAY);
  const prev = transactions.filter((t) => {
    const age = now - +new Date(t.date);
    return age >= days * DAY && age < 2 * days * DAY;
  });
  if (prev.length === 0) return null;
  const p = metric(prev, accountId);
  if (p === 0) return null;
  return ((metric(curr, accountId) - p) / p) * 100;
}


// ─────────────────────────────────────────────────────────────────────────────
// «Cartera» aggregation over `Movement`s. Every function takes the WHOLE filtered
// set, never one page of it, and none of them counts a move between the player's
// own accounts as money in or out.
// ─────────────────────────────────────────────────────────────────────────────

/** Local calendar day, "YYYY-MM-DD". */
export function dayKey(d: Date | string | number): string {
  const x = new Date(d);
  const m = String(x.getMonth() + 1).padStart(2, "0");
  const day = String(x.getDate()).padStart(2, "0");
  return `${x.getFullYear()}-${m}-${day}`;
}

export interface PeriodSummary { count: number; income: number; expense: number; net: number; internal: number }

/** Count of rows, Entradas, Salidas and Resultado over the whole set; internal moves are counted
 *  in `internal` and left out of the sums. */
export function periodSummary(movs: readonly Movement[]): PeriodSummary {
  let income = 0;
  let expense = 0;
  let internal = 0;
  for (const m of movs) {
    if (m.internal) { internal++; continue; }
    if (m.direction === "in") income += m.amount;
    else expense += m.amount;
  }
  return { count: movs.length, income, expense, net: income - expense, internal };
}

export interface CategoryTotal { id: CategoryId; label: string; hex: string; value: number; share: number }

/** Totals by category for one direction ("A dónde va" = out, "De dónde viene" = in), desc. */
export function byCategory(movs: readonly Movement[], direction: "in" | "out"): CategoryTotal[] {
  const acc = new Map<CategoryId, number>();
  let total = 0;
  for (const m of movs) {
    if (m.internal || m.direction !== direction) continue;
    acc.set(m.category, (acc.get(m.category) ?? 0) + m.amount);
    total += m.amount;
  }
  return [...acc.entries()]
    .map(([id, value]) => ({ id, value, hex: CATEGORIES[id].hex, label: CATEGORIES[id].label, share: total > 0 ? value / total : 0 }))
    .sort((a, b) => b.value - a.value);
}

/** The biggest outgoing movements (internal moves are not spending). */
export function biggestSpends(movs: readonly Movement[], limit = 5): Movement[] {
  return movs
    .filter((m) => !m.internal && m.direction === "out")
    .sort((a, b) => b.amount - a.amount || b.id - a.id)
    .slice(0, limit);
}

/** Signed effect of a movement on a balance. `scope` = one account id; omitted = all the
 *  player's accounts together (internal moves then net to zero). */
export function balanceDelta(m: Movement, scope?: number): number {
  if (scope === undefined) {
    if (m.internal) return 0;
    return m.direction === "in" ? m.amount : -m.amount;
  }
  let d = 0;
  if (m.raw.from === scope) d -= m.amount;
  if (m.raw.to === scope) d += m.amount;
  return d;
}

export interface DayBalance { day: string; balance: number; delta: number }

/**
 * Balance at the END of each of the last `days` days (oldest first), walked BACKWARDS from
 * the balance the accounts hold right now — the ledger rows carry per-account balances only,
 * so the total is rebuilt from the current figure and the deltas, never from a stale row.
 */
export function dailyBalanceSeries(
  movs: readonly Movement[],
  currentBalance: number,
  days: number,
  opts: { scope?: number; now?: number } = {},
): DayBalance[] {
  const now = opts.now ?? Date.now();
  const deltas = new Map<string, number>();
  for (const m of movs) {
    const d = balanceDelta(m, opts.scope);
    if (d === 0) continue;
    const k = dayKey(m.date);
    deltas.set(k, (deltas.get(k) ?? 0) + d);
  }
  const out: DayBalance[] = [];
  let bal = currentBalance;
  for (let i = 0; i < days; i++) {
    const k = dayKey(now - i * DAY);
    const delta = deltas.get(k) ?? 0;
    out.push({ day: k, balance: bal, delta });
    bal -= delta;
  }
  return out.reverse();
}

export interface CalendarDay { day: number; key: string; income: number; expense: number; count: number }

/** Per-day Entradas/Salidas for one month (`month` is 0-based), keyed by day of month. */
export function calendarDays(movs: readonly Movement[], year: number, month: number): Map<number, CalendarDay> {
  const out = new Map<number, CalendarDay>();
  for (const m of movs) {
    const d = new Date(m.date);
    if (d.getFullYear() !== year || d.getMonth() !== month) continue;
    const day = d.getDate();
    const cell = out.get(day) ?? { day, key: dayKey(d), income: 0, expense: 0, count: 0 };
    cell.count++;
    if (!m.internal) {
      if (m.direction === "in") cell.income += m.amount;
      else cell.expense += m.amount;
    }
    out.set(day, cell);
  }
  return out;
}

export interface DayGroup { key: string; date: string; items: Movement[] }

export interface Grouped {
  groups: DayGroup[];
  /** Id of the first movement the player had already seen ("Lo de abajo ya lo habías visto"
   *  goes right above it), or null when nothing is new / nothing was seen yet. */
  seenFromId: number | null;
}

/** Newest-first rows grouped by calendar day, with the seen/unseen divider position. */
export function groupByDay(movs: readonly Movement[], lastVisitAt: number | null): Grouped {
  const groups: DayGroup[] = [];
  let seenFromId: number | null = null;
  let sawNew = false;
  for (const m of movs) {
    const k = dayKey(m.date);
    const last = groups[groups.length - 1];
    if (last && last.key === k) last.items.push(m);
    else groups.push({ key: k, date: m.date, items: [m] });
    if (lastVisitAt != null) {
      const isNew = +new Date(m.date) > lastVisitAt;
      if (isNew) sawNew = true;
      else if (sawNew && seenFromId === null) seenFromId = m.id;
    }
  }
  return { groups, seenFromId };
}

export interface SinceLastVisit { count: number; net: number; since: number }

/** What changed since the player last marked things as seen; null the first time (no baseline). */
export function sinceLastVisit(movs: readonly Movement[], lastVisitAt: number | null): SinceLastVisit | null {
  if (lastVisitAt == null) return null;
  let count = 0;
  let net = 0;
  for (const m of movs) {
    if (m.internal || +new Date(m.date) <= lastVisitAt) continue;
    count++;
    net += m.direction === "in" ? m.amount : -m.amount;
  }
  return { count, net, since: lastVisitAt };
}
