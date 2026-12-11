/**
 * The Pagos ticket as a pure reducer. The Idempotency-Key is minted ONCE per ticket and
 * lives in the state: a retry after a failed call dispatches `retry` and sends the SAME key,
 * so the server replays instead of charging twice ("no se cobrará dos veces si lo reintentas"
 * is only true because of this). "Otra operación" dispatches `again`, which mints a new one.
 */

export type TicketMode = "enviar" | "mover";
export type TicketStatus = "draft" | "pending" | "sent" | "failed";

export interface TicketRecipient { name: string; accountId: number }

/**
 * Why the last call failed, which decides what the player is told:
 * - `offline`: no connection to Teras, the request never left;
 * - `lost`: it left but no answer came back, so the money MAY have moved (Reintentar replays);
 * - `server`: Teras refused it (`reason` is its message, when it sent one); nothing moved;
 * - `replayed`: the key was already paid for a DIFFERENT ticket, i.e. the player edited the
 *   ticket after a lost answer and the first attempt had in fact gone through.
 */
export type TicketFailureKind = "offline" | "lost" | "server" | "replayed";
export interface TicketFailure { kind: TicketFailureKind; reason?: string }

export interface Ticket {
  /** Idempotency-Key for POST /starbank/transfer. */
  key: string;
  mode: TicketMode;
  /** Paying account. */
  fromId: number | null;
  /** Mover only: the receiving own account. */
  toId: number | null;
  /** Enviar only. */
  recipient: TicketRecipient | null;
  /** Whole ₽; 0 while empty. */
  amount: number;
  /** As typed, 0..60 chars. */
  concept: string;
  status: TicketStatus;
  /** Ledger id once the server has settled it. */
  transactionId: number | null;
  /** Set while `status` is "failed". */
  failure: TicketFailure | null;
}

export type TicketAction =
  | { type: "mode"; mode: TicketMode }
  | { type: "from"; id: number | null }
  | { type: "to"; id: number | null }
  | { type: "swap" }
  | { type: "recipient"; recipient: TicketRecipient | null }
  | { type: "amount"; amount: number }
  | { type: "concept"; concept: string }
  | { type: "submit" }
  | { type: "success"; transactionId: number }
  | { type: "fail"; failure?: TicketFailure }
  /** Reintentar: back to pending with the SAME key. */
  | { type: "retry" }
  /** Cerrar sin enviar: back to editing, same key (nothing was charged). */
  | { type: "edit" }
  /** Otra operación: a fresh ticket (new key) on the same paying account. */
  | { type: "again" };

export const CONCEPT_MAX = 60;

export type KeyMint = () => string;
const defaultMint: KeyMint = () => crypto.randomUUID();

export function newTicket(init: Partial<Omit<Ticket, "key" | "status" | "transactionId" | "failure">> = {}, mint: KeyMint = defaultMint): Ticket {
  return {
    key: mint(),
    mode: "enviar",
    fromId: null,
    toId: null,
    recipient: null,
    amount: 0,
    concept: "",
    ...init,
    status: "draft",
    transactionId: null,
    failure: null,
  };
}

export function ticketReducer(state: Ticket, action: TicketAction, mint: KeyMint = defaultMint): Ticket {
  switch (action.type) {
    case "mode":
      return { ...state, mode: action.mode, recipient: null, toId: null };
    case "from":
      return { ...state, fromId: action.id };
    case "to":
      return { ...state, toId: action.id };
    case "swap":
      return { ...state, fromId: state.toId, toId: state.fromId };
    case "recipient":
      return { ...state, recipient: action.recipient };
    case "amount":
      return { ...state, amount: Math.max(0, Math.round(action.amount) || 0) };
    case "concept":
      return { ...state, concept: action.concept.slice(0, CONCEPT_MAX) };
    case "submit":
      return state.status === "pending" || state.status === "sent" ? state : { ...state, status: "pending", failure: null };
    case "success":
      return { ...state, status: "sent", transactionId: action.transactionId };
    case "fail":
      return { ...state, status: "failed", failure: action.failure ?? { kind: "server" } };
    case "retry":
      return state.status === "failed" ? { ...state, status: "pending", failure: null } : state;
    case "edit":
      return state.status === "failed" ? { ...state, status: "draft", failure: null } : state;
    case "again":
      return newTicket({ mode: state.mode, fromId: state.fromId }, mint);
  }
}

export type BlockerKey =
  | "recipient" | "amount" | "funds" | "dailyLimit" | "sameAccounts" | "noSource" | "noTarget" | "offline";

export interface Blocker {
  key: BlockerKey;
  /** For the copy that names the account and its balance (`left` = what the daily limit still allows). */
  params?: { account: string; balance: number; left?: number };
}

export interface BlockerContext {
  accounts: ReadonlyArray<{ id: number; name: string; balance: number }>;
  offline: boolean;
  /** Account id -> what the player's daily limit still allows today (only accounts they use as a Miembro). */
  limits?: ReadonlyMap<number, number>;
}

/**
 * Why the ticket cannot be confirmed, in the order the player should fix them; empty when it can.
 * The server stays the authority (this only stops a doomed request from leaving).
 */
export function ticketBlockers(t: Ticket, ctx: BlockerContext): Blocker[] {
  const out: Blocker[] = [];
  const from = ctx.accounts.find((a) => a.id === t.fromId);
  if (!from) out.push({ key: "noSource" });
  if (t.mode === "enviar") {
    if (!t.recipient) out.push({ key: "recipient" });
  } else {
    if (t.toId == null) out.push({ key: "noTarget" });
    else if (t.toId === t.fromId) out.push({ key: "sameAccounts" });
  }
  if (!Number.isFinite(t.amount) || t.amount <= 0) out.push({ key: "amount" });
  else if (from && t.amount > from.balance) out.push({ key: "funds", params: { account: from.name, balance: from.balance } });
  else if (from && ctx.limits?.has(from.id) && t.amount > (ctx.limits.get(from.id) ?? 0)) {
    out.push({ key: "dailyLimit", params: { account: from.name, balance: from.balance, left: ctx.limits.get(from.id) ?? 0 } });
  }
  if (ctx.offline) out.push({ key: "offline" });
  return out;
}

/** Can the confirm button fire: nothing blocks it and no call is in flight. */
export function canConfirm(t: Ticket, ctx: BlockerContext): boolean {
  return t.status === "draft" && ticketBlockers(t, ctx).length === 0;
}

export interface TransferBody { from: number; to: number; amount: number; concept: string }

/** The POST body. An empty concept sends the default ("Transferencia" / "Entre tus cuentas"). */
export function transferBody(t: Ticket, defaults: { enviar: string; mover: string }): TransferBody | null {
  const to = t.mode === "enviar" ? t.recipient?.accountId : t.toId;
  if (t.fromId == null || to == null) return null;
  const typed = t.concept.trim();
  return { from: t.fromId, to, amount: t.amount, concept: typed || defaults[t.mode] };
}
