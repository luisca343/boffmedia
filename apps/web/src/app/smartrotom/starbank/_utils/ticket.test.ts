import { describe, expect, it } from "vitest"
import { canConfirm, newTicket, ticketBlockers, ticketReducer, transferBody, type Ticket, type TicketAction } from "./ticket"

let n = 0
const mint = () => `key-${++n}`
const accounts = [{ id: 1, name: "Principal", balance: 1000 }, { id: 2, name: "Ahorros", balance: 50 }]
const ctx = { accounts, offline: false }
const run = (t: Ticket, ...actions: TicketAction[]) => actions.reduce((s, a) => ticketReducer(s, a, mint), t)

describe("ticket Idempotency-Key", () => {
  it("is minted once per ticket", () => {
    const t = newTicket({}, mint)
    const k = t.key
    const edited = run(t, { type: "amount", amount: 50 }, { type: "recipient", recipient: { name: "Ash", accountId: 9 } }, { type: "concept", concept: "hola" })
    expect(edited.key).toBe(k)
  })

  it("is kept across a failed call and Reintentar", () => {
    const t = run(newTicket({ fromId: 1, amount: 10, recipient: { name: "Ash", accountId: 9 } }, mint), { type: "submit" })
    const k = t.key
    const failed = ticketReducer(t, { type: "fail", failure: { kind: "offline" } }, mint)
    expect(failed.status).toBe("failed")
    expect(failed.failure).toEqual({ kind: "offline" })
    const retried = ticketReducer(failed, { type: "retry" }, mint)
    expect(retried).toMatchObject({ status: "pending", key: k, failure: null })
  })

  it("records why it failed, a plain refusal by default", () => {
    const t = run(newTicket({}, mint), { type: "submit" })
    expect(ticketReducer(t, { type: "fail" }, mint).failure).toEqual({ kind: "server" })
    const replayed = ticketReducer(t, { type: "fail", failure: { kind: "replayed" } }, mint)
    expect(replayed.failure?.kind).toBe("replayed")
    expect(ticketReducer(replayed, { type: "edit" }, mint)).toMatchObject({ status: "draft", failure: null, key: t.key })
  })

  it("is kept when the player closes without sending and edits again", () => {
    const failed = run(newTicket({}, mint), { type: "submit" }, { type: "fail" })
    const back = ticketReducer(failed, { type: "edit" }, mint)
    expect(back.status).toBe("draft")
    expect(back.key).toBe(failed.key)
  })

  it("is new after Otra operación, and the account is kept", () => {
    const sent = run(newTicket({ fromId: 2, mode: "mover" }, mint), { type: "submit" }, { type: "success", transactionId: 4821 })
    expect(sent).toMatchObject({ status: "sent", transactionId: 4821 })
    const next = ticketReducer(sent, { type: "again" }, mint)
    expect(next.key).not.toBe(sent.key)
    expect(next).toMatchObject({ status: "draft", fromId: 2, mode: "mover", amount: 0, transactionId: null })
  })

  it("does not submit twice while pending", () => {
    const t = run(newTicket({}, mint), { type: "submit" })
    expect(ticketReducer(t, { type: "submit" }, mint)).toBe(t)
    expect(ticketReducer(t, { type: "retry" }, mint)).toBe(t)
  })
})

describe("ticket editing", () => {
  it("clamps concept to 60 and amount to a whole non-negative number", () => {
    const t = run(newTicket({}, mint), { type: "concept", concept: "x".repeat(80) }, { type: "amount", amount: 12.6 })
    expect(t.concept).toHaveLength(60)
    expect(t.amount).toBe(13)
    expect(ticketReducer(t, { type: "amount", amount: -5 }, mint).amount).toBe(0)
  })

  it("clears the other mode's picks when switching and swaps De/A", () => {
    const m = run(newTicket({ recipient: { name: "Ash", accountId: 9 } }, mint), { type: "mode", mode: "mover" })
    expect(m.recipient).toBeNull()
    const s = run(m, { type: "from", id: 1 }, { type: "to", id: 2 }, { type: "swap" })
    expect([s.fromId, s.toId]).toEqual([2, 1])
  })
})

describe("ticketBlockers", () => {
  it("enviar: recipient, amount, funds in that order", () => {
    const t = newTicket({ fromId: 1 }, mint)
    expect(ticketBlockers(t, ctx).map((b) => b.key)).toEqual(["recipient", "amount"])
    const broke = { ...t, recipient: { name: "Ash", accountId: 9 }, amount: 5000 }
    expect(ticketBlockers(broke, ctx)).toEqual([{ key: "funds", params: { account: "Principal", balance: 1000 } }])
    expect(ticketBlockers({ ...broke, amount: 1000 }, ctx)).toEqual([])
  })

  it("mover: two different accounts and enough funds in the source", () => {
    const t = newTicket({ mode: "mover", fromId: 1, toId: 1, amount: 10 }, mint)
    expect(ticketBlockers(t, ctx).map((b) => b.key)).toEqual(["sameAccounts"])
    expect(ticketBlockers({ ...t, toId: null }, ctx).map((b) => b.key)).toEqual(["noTarget"])
    expect(ticketBlockers({ ...t, fromId: 2, toId: 1, amount: 60 }, ctx)[0]).toMatchObject({ key: "funds", params: { account: "Ahorros", balance: 50 } })
  })

  it("offline blocks confirm even when everything else is fine", () => {
    const t = newTicket({ fromId: 1, amount: 10, recipient: { name: "Ash", accountId: 9 } }, mint)
    expect(canConfirm(t, ctx)).toBe(true)
    expect(ticketBlockers(t, { ...ctx, offline: true }).map((b) => b.key)).toEqual(["offline"])
    expect(canConfirm(t, { ...ctx, offline: true })).toBe(false)
    expect(canConfirm({ ...t, status: "pending" }, ctx)).toBe(false)
  })
})

describe("transferBody", () => {
  const defaults = { enviar: "Transferencia", mover: "Entre tus cuentas" }
  it("sends the typed concept or the mode's default", () => {
    const t = newTicket({ fromId: 1, amount: 10, recipient: { name: "Ash", accountId: 9 } }, mint)
    expect(transferBody(t, defaults)).toEqual({ from: 1, to: 9, amount: 10, concept: "Transferencia" })
    expect(transferBody({ ...t, concept: "  café " }, defaults)?.concept).toBe("café")
    expect(transferBody({ ...t, mode: "mover", toId: 2 }, defaults)).toEqual({ from: 1, to: 2, amount: 10, concept: "Entre tus cuentas" })
    expect(transferBody(newTicket({}, mint), defaults)).toBeNull()
  })
})

describe("daily limit of a shared account", () => {
  const t = newTicket({ fromId: 1, amount: 300, recipient: { name: "Ash", accountId: 9 } }, mint)
  it("blocks an amount over what the Miembro can still pay today", () => {
    const b = ticketBlockers(t, { ...ctx, limits: new Map([[1, 200]]) })
    expect(b.map((x) => x.key)).toEqual(["dailyLimit"])
    expect(b[0].params).toMatchObject({ account: "Principal", left: 200 })
  })
  it("lets an amount inside the limit through, and ignores accounts without one", () => {
    expect(ticketBlockers(t, { ...ctx, limits: new Map([[1, 300]]) })).toEqual([])
    expect(ticketBlockers(t, { ...ctx, limits: new Map([[2, 0]]) })).toEqual([])
  })
  it("reports missing funds before the limit", () => {
    const poor = newTicket({ fromId: 2, amount: 80, recipient: { name: "Ash", accountId: 9 } }, mint)
    expect(ticketBlockers(poor, { ...ctx, limits: new Map([[2, 10]]) }).map((x) => x.key)).toEqual(["funds"])
  })
})
