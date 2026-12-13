import { describe, it, expect } from "vitest"
import { toTramiteItems, type TramiteItem } from "../../_hooks/useTramites"
import type { TramiteMulta } from "../../_types"
import { canPay, dueAt, isLate, lookOf, matchesFilter, headline } from "./tramiteMeta"

const DAY = 86_400_000
const NOW = Date.parse("2026-12-11T12:00:00Z")

const multa = (over: Partial<TramiteMulta> = {}, toAct = true): TramiteItem => ({
  key: "multa:1",
  kind: "multa",
  code: "M-0001",
  status: "pending",
  createdAt: new Date(NOW - 2 * DAY).toISOString(),
  toAct,
  raw: { id: 1, code: "M-0001", amount: 240, status: "pending", reason: "x", createdAt: new Date(NOW - 2 * DAY).toISOString(), canAppeal: true, ...over } as TramiteMulta,
})

describe("tramiteMeta", () => {
  it("gives a fine seven days to pay", () => {
    expect(dueAt({ createdAt: "2026-12-01T00:00:00Z" }).toISOString()).toBe("2026-12-08T00:00:00.000Z")
  })

  it("marks only unpaid fines past the window as late", () => {
    const old = new Date(NOW - 8 * DAY).toISOString()
    expect(isLate({ status: "pending", createdAt: old }, NOW)).toBe(true)
    expect(isLate({ status: "paid", createdAt: old }, NOW)).toBe(false)
    expect(isLate({ status: "pending", createdAt: new Date(NOW - DAY).toISOString() }, NOW)).toBe(false)
  })

  it("lets a fine be paid only while pending, never under appeal", () => {
    expect(canPay({ status: "pending" })).toBe(true)
    expect(canPay({ status: "appealed" })).toBe(false)
    expect(canPay({ status: "paid" })).toBe(false)
    expect(canPay({ status: "cancelled" })).toBe(false)
  })

  it("derives «En apelación» from an open appeal: not to act, not late, no payment", () => {
    const old = new Date(NOW - 9 * DAY).toISOString()
    const fine = { id: 1, code: "M-0001", amount: 240, status: "pending", reason: "x", createdAt: old, canAppeal: false, appealId: 5 }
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

  it("shortens a report to its first line", () => {
    expect(headline({ description: "Primera línea\nsegunda" })).toBe("Primera línea")
    expect(headline({ description: "a".repeat(120) }, 20)).toHaveLength(20)
  })
})
