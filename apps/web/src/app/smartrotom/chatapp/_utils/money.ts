import { ApiError } from "@/services/boffAPI";

/** Longest concept the server accepts. */
export const MONEY_CONCEPT_MAX = 60;
/** Digits an amount may have: keeps the number a safe integer. */
export const MONEY_AMOUNT_DIGITS = 12;

/** The stored body of a «money» message (written by the server, never by the client). */
export interface MoneyData {
  amount: number;
  concept: string;
  fromUuid: string;
  toUuid: string;
  transactionId?: string | number;
}

/** The body of a money row, or null when it does not parse or is incomplete (never shown raw). */
export function parseMoney(content: string): MoneyData | null {
  let raw: unknown;
  try {
    raw = JSON.parse(content);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<MoneyData>;
  if (typeof r.amount !== "number" || !Number.isSafeInteger(r.amount) || r.amount < 1) return null;
  if (typeof r.fromUuid !== "string" || !r.fromUuid || typeof r.toUuid !== "string" || !r.toUuid) return null;
  return {
    amount: r.amount,
    concept: typeof r.concept === "string" ? r.concept : "",
    fromUuid: r.fromUuid,
    toUuid: r.toUuid,
    ...(r.transactionId != null ? { transactionId: r.transactionId } : {}),
  };
}

/** «1.234 ¥» (grouping always on, also for four digits), in the player's language. */
export function formatYen(amount: number, locale: string): string {
  const grouped = new Intl.NumberFormat(locale, { useGrouping: "always" as unknown as boolean, maximumFractionDigits: 2 }).format(amount);
  return `${grouped} ¥`;
}

/** What the amount field holds: digits only, no leading zeros, capped. */
export function cleanAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, MONEY_AMOUNT_DIGITS);
  return digits.replace(/^0+(?=\d)/, "");
}

/** The whole amount typed, or null when the field is empty or not a positive integer. */
export function parseAmount(raw: string): number | null {
  const s = raw.trim();
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

export type MoneyBlocker = "empty" | "zero" | "balanceLoading" | "balanceUnknown" | "over";

/**
 * Why «Revisar envío» is blocked, or null. `balance` is undefined while it loads, null when the
 * player has no personal account or it could not be read.
 */
export function amountBlocker(raw: string, balance: number | null | undefined): MoneyBlocker | null {
  if (raw.trim() === "") return "empty";
  const amount = parseAmount(raw);
  if (amount == null) return "zero";
  if (balance === undefined) return "balanceLoading";
  if (balance === null) return "balanceUnknown";
  if (amount > balance) return "over";
  return null;
}

/** The concept as it will be sent: trimmed, cut at the limit. */
export const cleanConcept = (raw: string) => raw.trim().slice(0, MONEY_CONCEPT_MAX);

// ---- the key of one ticket ------------------------------------------------------------------------

export interface MoneyTicket {
  amount: number;
  concept: string;
  key: string;
}

const KEY_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const isValidKey = (k: string) => KEY_RE.test(k);

/** A fresh Idempotency-Key: a random UUID, or a random string where `crypto.randomUUID` is missing. */
export function newMoneyKey(): string {
  const c = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;
  if (c && typeof c.randomUUID === "function") return c.randomUUID();
  const bytes = new Uint8Array(16);
  if (c && typeof c.getRandomValues === "function") c.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Tickets not settled yet, per chat. Module scope: closing the tray after a timeout must not lose the key. */
const open = new Map<number, MoneyTicket>();

/**
 * The ticket for what the player is about to confirm. The same amount and concept as the ticket
 * still open in this chat give the same key (a retry never creates a second transfer); anything
 * else, or no open ticket, gives a new key.
 */
export function ticketFor(chatId: number, amount: number, concept: string, make: () => string = newMoneyKey): MoneyTicket {
  const prev = open.get(chatId);
  if (prev && prev.amount === amount && prev.concept === concept) return prev;
  const next = { amount, concept, key: make() };
  open.set(chatId, next);
  return next;
}

/** The server accepted the ticket: the next one starts from a new key. */
export const settleTicket = (chatId: number) => void open.delete(chatId);

/** Test seam: forget every open ticket. */
export const resetTickets = () => open.clear();

// ---- failures -------------------------------------------------------------------------------------

export type MoneyFailure = "funds" | "blocked" | "offline" | "other";

/** How a failed send reads to the player. A request that never got an answer is «offline». */
export function moneyFailure(e: unknown): MoneyFailure {
  if (e instanceof ApiError) {
    if (e.code === "CHAT_BLOCKED") return "blocked";
    if (e.code === "BANK_INSUFFICIENT_FUNDS") return "funds";
    if (e.statusCode === 0 || e.statusCode === 408 || e.statusCode === 502 || e.statusCode === 503 || e.statusCode === 504) return "offline";
    return "other";
  }
  return "offline";
}
