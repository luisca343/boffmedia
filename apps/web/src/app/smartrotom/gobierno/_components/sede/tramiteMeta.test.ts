import { describe, it, expect } from "vitest"
import { toTramiteItems, type TramiteItem } from "../../_hooks/useTramites"
import type { TramiteMulta } from "../../_types"
import { canPay, dueAt, isLate, lookOf, matchesFilter, headline } from "./tramiteMeta"

const DAY = 86_400_000
const NOW = Date.parse("2026-12-11T12:00:00Z")

const due = (created: string) => new Date(Date.parse(created) + 7 * DAY).toISOString()

const multa = (over: Partial<TramiteMulta> = {}, toAct = true): TramiteItem => ({
  key: "multa:1",
  kind: "multa",
  code: "M-0001",
  status: "pending",
  createdAt: new Date(NOW - 2 * DAY).toISOString(),
  toAct,
  raw: { id: 1, code: "M-0001", amount: 240, status: "pending", reason: "x", createdAt: new Date(NOW - 2 * DAY).toISOString(), expiresAt: due(over.createdAt ?? new Date(NOW - 2 * DAY).toISOString()), canAppeal: true, ...over } as TramiteMulta,
})

describe("tramiteMeta", () => {
  it("reads the due date the server stored, and none for an old fine", () => {
    expect(dueAt({ expiresAt: "2026-12-08T00:00:00.000Z" })?.toISOString()).toBe("2026-12-08T00:00:00.000Z")
    expect(dueAt({ expiresAt: null })).toBeNull()
    expect(dueAt({})).toBeNull()
  })

  it("marks only unpaid fines past their due date as late; no due date, never", () => {
    const past = new Date(NOW - DAY).toISOString()
    expect(isLate({ status: "pending", expiresAt: past }, NOW)).toBe(true)
    expect(isLate({ status: "paid", expiresAt: past }, NOW)).toBe(false)
    expect(isLate({ status: "pending", expiresAt: new Date(NOW + DAY).toISOString() }, NOW)).toBe(false)
    expect(isLate({ status: "pending", expiresAt: null }, NOW)).toBe(false)
  })

  it("puts an overdue fine first among the things to do, and an old fine without a due date never rises", () => {
    const row = (id: number, ageDays: number, expiresAt: string | null) => ({
      id, code: `M-${id}`, amount: 100, status: "pending", reason: "x", createdAt: new Date(NOW - ageDays * DAY).toISOString(), expiresAt, canAppeal: true,
    })
    const items = toTramiteItems(
      { multas: [row(1, 1, due(new Date(NOW - DAY).toISOString())), row(2, 20, null), row(3, 9, new Date(NOW - 2 * DAY).toISOString())], denuncias: [], apelaciones: [] },
      NOW,
    )
    expect(items.map((i) => i.code)).toEqual(["M-3", "M-1", "M-2"])
    expect(lookOf(items[2]!, NOW)).toMatchObject({ statusKey: "toPay", tone: "pend" })
  })

  it("lets a fine be paid only while pending, never under appeal", () => {
    expect(canPay({ status: "pending" })).toBe(true)
    expect(canPay({ status: "appealed" })).toBe(false)
    expect(canPay({ status: "paid" })).toBe(false)
    expect(canPay({ status: "cancelled" })).toBe(false)
  })

  it("derives «En apelación» from an open appeal: not to act, not late, no payment", () => {
    const old = new Date(NOW - 9 * DAY).toISOString()
    const fine = { id: 1, code: "M-0001", amount: 240, status: "pending", reason: "x", createdAt: old, expiresAt: due(old), canAppeal: false, appealId: 5 }
    const apelacion = (status: string) => ({ id: 5, code: "A-0005", multaId: 1, multaCode: "M-0001", status, grounds: "g", createdAt: old })
    const open = toTramiteItems({ multas: [fine], denuncias: [], apelaciones: [apelacion("pending")] })
    expect(open[0]).toMatchObject({ kind: "multa", status: "appealed", toAct: false })
    expect(lookOf(open[0]!, NOW)).toMatchObject({ statusKey: "appealed", tone: "live" })
    expect(canPay(open[0]!.raw as TramiteMulta)).toBe(false)
    expect(matchesFilter(open[0]!, "hacer", NOW)).toBe(false)
    const decided = toTramiteItems({ multas: [fine], denuncias: [], apelaciones: [apelacion("upheld")] })
    expect(decided[0]).toMatchObject({ status: "pending", toAct: true })
    expect(lookOf(decided[0]!, NOW)).toMatchObject({ statusKey: "toPay", tone: "bad" })
  })

  it("reads a fine waiting for payment as «Por pagar», red once late", () => {
    expect(lookOf(multa(), NOW)).toMatchObject({ statusKey: "toPay", tone: "pend", group: "multas" })
    const late = multa({ createdAt: new Date(NOW - 9 * DAY).toISOString() })
    expect(lookOf(late, NOW)).toMatchObject({ statusKey: "toPay", tone: "bad" })
  })

  it("filters Por hacer, Multas and Denuncias", () => {
    const paid = multa({ status: "paid" }, false)
    expect(matchesFilter(paid, "hacer", NOW)).toBe(false)
    expect(matchesFilter(paid, "multas", NOW)).toBe(true)
    expect(matchesFilter(paid, "denuncias", NOW)).toBe(false)
    expect(matchesFilter(paid, "todo", NOW)).toBe(true)
  })

  it("lists the caller's own avisos as records: code, tone by status, own group and filter, never to act on", () => {
    const aviso = (id: number, status: string, at: number) => ({ id, code: `V-000${id}`, buscadoCode: "B-0004", place: "Plaza", text: "Lo vi cerca", status, resolution: status === "discarded" ? "No coincide" : null, createdAt: new Date(at).toISOString(), resolvedAt: null })
    const items = toTramiteItems(
      { multas: [], denuncias: [], apelaciones: [], avisos: [aviso(1, "pending", NOW - 3 * DAY), aviso(2, "confirmed", NOW - DAY), aviso(3, "discarded", NOW - 2 * DAY)] },
      NOW,
    )
    expect(items.map((i) => i.code)).toEqual(["V-0002", "V-0003", "V-0001"])
    expect(items[0]).toMatchObject({ kind: "aviso", toAct: false })
    expect(lookOf(items[0]!, NOW)).toMatchObject({ statusKey: "confirmed", tone: "ok", group: "avisos" })
    expect(lookOf(items[1]!, NOW)).toMatchObject({ statusKey: "discarded", tone: "neu" })
    expect(lookOf(items[2]!, NOW)).toMatchObject({ statusKey: "pending", tone: "pend" })
    expect(matchesFilter(items[2]!, "avisos", NOW)).toBe(true)
    expect(matchesFilter(items[2]!, "hacer", NOW)).toBe(false)
    expect(matchesFilter(items[2]!, "multas", NOW)).toBe(false)
    expect(toTramiteItems({ multas: [], denuncias: [], apelaciones: [] }, NOW)).toEqual([])
  })

  it("shortens a report to its first line", () => {
    expect(headline({ description: "Primera línea\nsegunda" })).toBe("Primera línea")
    expect(headline({ description: "a".repeat(120) }, 20)).toHaveLength(20)
  })
})
