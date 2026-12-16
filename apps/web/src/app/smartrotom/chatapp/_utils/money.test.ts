import { beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "@/services/boffAPI";
import type { ChatVM, MsgVM } from "../_types/view";
import {
  amountBlocker,
  cleanAmountInput,
  cleanConcept,
  formatYen,
  isValidKey,
  moneyFailure,
  newMoneyKey,
  parseAmount,
  parseMoney,
  resetTickets,
  settleTicket,
  ticketFor,
} from "./money";
import { previewOf } from "./preview";
import { quoteText } from "./quote";
import { search } from "./search";

const body = JSON.stringify({ amount: 1234, concept: "Bayas", fromUuid: "me", toUuid: "you", transactionId: 9, idempotencyKey: "chat_x" });
const t = (key: string) => key;

describe("parseMoney", () => {
  it("reads the card the server wrote", () => {
    expect(parseMoney(body)).toEqual({ amount: 1234, concept: "Bayas", fromUuid: "me", toUuid: "you", transactionId: 9 });
  });
  it("rejects broken or incomplete bodies instead of showing raw JSON", () => {
    expect(parseMoney("{")).toBeNull();
    expect(parseMoney("[]")).toBeNull();
    expect(parseMoney(JSON.stringify({ amount: 0, fromUuid: "a", toUuid: "b" }))).toBeNull();
    expect(parseMoney(JSON.stringify({ amount: 1.5, fromUuid: "a", toUuid: "b" }))).toBeNull();
    expect(parseMoney(JSON.stringify({ amount: 5, fromUuid: "a" }))).toBeNull();
  });
  it("accepts a card without concept", () => {
    expect(parseMoney(JSON.stringify({ amount: 5, fromUuid: "a", toUuid: "b" }))?.concept).toBe("");
  });
});

describe("amounts", () => {
  it("groups thousands, also with four digits", () => {
    expect(formatYen(1234, "es-ES")).toBe("1.234 ¥");
    expect(formatYen(250, "es-ES")).toBe("250 ¥");
  });
  it("keeps only digits, no leading zeros", () => {
    expect(cleanAmountInput("1.2a3")).toBe("123");
    expect(cleanAmountInput("007")).toBe("7");
    expect(cleanAmountInput("0")).toBe("0");
  });
  it("parses a positive whole amount only", () => {
    expect(parseAmount("250")).toBe(250);
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("1.5")).toBeNull();
  });
  it("blocks empty, zero, unknown balance and over-balance; lets a covered amount through", () => {
    expect(amountBlocker("", 100)).toBe("empty");
    expect(amountBlocker("0", 100)).toBe("zero");
    expect(amountBlocker("5", undefined)).toBe("balanceLoading");
    expect(amountBlocker("5", null)).toBe("balanceUnknown");
    expect(amountBlocker("101", 100)).toBe("over");
    expect(amountBlocker("100", 100)).toBeNull();
  });
  it("cuts the concept at 60 and trims it", () => {
    expect(cleanConcept("  hola  ")).toBe("hola");
    expect(cleanConcept("x".repeat(80))).toHaveLength(60);
  });
});

describe("key lifecycle", () => {
  beforeEach(() => resetTickets());
  it("generates keys the server accepts", () => {
    expect(isValidKey(newMoneyKey())).toBe(true);
    expect(newMoneyKey()).not.toBe(newMoneyKey());
  });
  it("reuses the key for the same amount and concept (retry after a timeout)", () => {
    let n = 0;
    const make = () => `key-${++n}-00000`;
    const a = ticketFor(1, 250, "Bayas", make);
    expect(ticketFor(1, 250, "Bayas", make).key).toBe(a.key);
    expect(n).toBe(1);
  });
  it("creates a new key once the amount or the concept changed", () => {
    let n = 0;
    const make = () => `key-${++n}-00000`;
    const a = ticketFor(1, 250, "Bayas", make);
    expect(ticketFor(1, 300, "Bayas", make).key).not.toBe(a.key);
    const b = ticketFor(1, 300, "Bayas", make);
    expect(ticketFor(1, 300, "Otra", make).key).not.toBe(b.key);
  });
  it("creates a new key after success", () => {
    let n = 0;
    const make = () => `key-${++n}-00000`;
    const a = ticketFor(1, 250, "", make);
    settleTicket(1);
    expect(ticketFor(1, 250, "", make).key).not.toBe(a.key);
  });
  it("keeps tickets apart per chat", () => {
    let n = 0;
    const make = () => `key-${++n}-00000`;
    expect(ticketFor(1, 250, "", make).key).not.toBe(ticketFor(2, 250, "", make).key);
  });
});

describe("moneyFailure", () => {
  const api = (statusCode: number, code?: string) => new ApiError({ statusCode, code, success: false });
  it("tells the cases apart", () => {
    expect(moneyFailure(api(400, "BANK_INSUFFICIENT_FUNDS"))).toBe("funds");
    expect(moneyFailure(api(403, "CHAT_BLOCKED"))).toBe("blocked");
    expect(moneyFailure(new TypeError("Failed to fetch"))).toBe("offline");
    expect(moneyFailure(api(504))).toBe("offline");
    expect(moneyFailure(api(404))).toBe("other");
  });
});

describe("money in the list, quotes and search", () => {
  const msg = { id: 1, chatId: 1, uuid: "me", type: "money", content: body, createdAt: "2026-12-16T10:00:00.000Z" } as unknown as MsgVM;
  const chat = { id: 1, type: 2, name: "x", members: [], messages: [msg], unread: 0 } as unknown as ChatVM;
  it("previews as the amount", () => {
    expect(previewOf(chat, "me", t, "es-ES")).toEqual({ icon: "coin", text: "preview.you: 1.234 ¥" });
  });
  it("never shows raw JSON for a broken body", () => {
    expect(previewOf({ ...chat, messages: [{ ...msg, content: "{" }] } as ChatVM, "me", t).text).toBe("preview.you: preview.moneyBare");
    expect(quoteText({ type: "money", excerpt: "{" }, t)).toBe("preview.moneyBare");
  });
  it("quotes as the amount", () => {
    expect(quoteText({ type: "money", excerpt: body }, t, "es-ES")).toBe("1.234 ¥");
  });
  it("is found by concept", () => {
    const r = search({ query: "bayas", kind: "all", myUuid: "me", chats: [chat], people: [], rowsOf: () => [msg] });
    expect(r.messages).toHaveLength(1);
    expect(r.messages[0].type).toBe("money");
  });
});
