import { describe, expect, it } from "vitest"
import type { ActionContext, Network, ViariaResult } from "../../_types/viaria"
import { reportAnomaly, reportIssue } from "./issues"
import { isCalendarDay, scheduleWork, validateWindow, type WorkDraft } from "./works"
import { changeAssetState } from "./edit"
import { ensayo, inventory } from "./__fixtures__/ensayo"

const ctx: ActionContext = { actor: "Luis", at: "2026-12-18T09:00:00Z" }
const draft = (over: Partial<WorkDraft> = {}): WorkDraft => ({ title: "Bacheo", segmentId: "s1", issueId: null, closes: true, startDate: "2026-12-18", endDate: "2026-12-20", reason: "Sustituir el firme", ...over })

function ok(r: ViariaResult): Network {
  if (!r.ok) throw new Error(`esperaba éxito: ${r.error}`)
  return r.network
}

describe("fechas de la obra", () => {
  it("acepta solo días del calendario real", () => {
    expect(isCalendarDay("2026-12-18")).toBe(true)
    expect(isCalendarDay("2026-02-30")).toBe(false)
    expect(isCalendarDay("2026-13-01")).toBe(false)
    expect(isCalendarDay("18/12/2026")).toBe(false)
  })

  it("informa de la fecha que falla y del orden", () => {
    expect(validateWindow("2026-12-18", "2026-12-20")).toBeNull()
    expect(validateWindow("2026-12-30", "2026-12-20")).toBe("endBeforeStart")
    expect(validateWindow("2026-02-30", "2026-03-01")).toBe("startInvalid")
    expect(validateWindow("2026-12-18", "")).toBe("endInvalid")
  })
})

describe("programar obras", () => {
  it("crea una obra programada con su propio identificador y auditoría", () => {
    const net = ok(scheduleWork(ensayo(), draft(), ctx))
    const work = net.works.find((w) => w.title === "Bacheo")
    expect(work?.state).toBe("scheduled")
    expect(net.audit.at(-1)?.action).toBe("work.schedule")
    // A scheduled work is only a plan: no closure exists until it starts.
    expect(net.causes.some((c) => c.sourceId === work?.id)).toBe(false)
  })

  it("rechaza fechas inválidas, motivo vacío y tramos inexistentes", () => {
    expect(scheduleWork(ensayo(), draft({ endDate: "2026-12-01" }), ctx)).toEqual({ ok: false, error: "invalid_input" })
    expect(scheduleWork(ensayo(), draft({ reason: "  " }), ctx)).toEqual({ ok: false, error: "invalid_input" })
    expect(scheduleWork(ensayo(), draft({ segmentId: "nope" }), ctx)).toEqual({ ok: false, error: "not_found" })
  })

  it("una incidencia tiene como mucho una obra abierta", () => {
    const base = ensayo()
    const issue = base.issues[0]
    const first = ok(scheduleWork(base, draft({ issueId: issue.id }), ctx))
    expect(scheduleWork(first, draft({ issueId: issue.id, title: "Segunda" }), ctx)).toEqual({ ok: false, error: "invalid_transition" })
  })
})

describe("partes", () => {
  it("un parte con corte confirmado crea el corte en la misma acción", () => {
    const net = ok(reportIssue(ensayo(), { title: "Bache", priority: "urgent", segmentId: "s4", assetId: null, detail: "", cutConfirmed: true }, ctx))
    expect(net.causes.some((c) => c.kind === "cut" && c.segmentId === "s4")).toBe(true)
    expect(net.audit.at(-1)?.changes.map((c) => c.field)).toEqual(["state", "cut"])
  })

  it("un elemento de otro tramo no puede asociarse al parte", () => {
    const r = reportIssue(inventory(), { title: "Señal", priority: "normal", segmentId: "s0", assetId: "a2", detail: "", cutConfirmed: false }, ctx)
    expect(r).toEqual({ ok: false, error: "invalid_input" })
  })

  it("si ya hay parte abierto para un elemento dañado, no se abre otro", () => {
    const net = inventory()
    const damaged = ok(changeAssetState(net, "a1", "damaged", ctx, { title: "Elemento a1", detail: "" }))
    // The inventory change already opened the report, so a second anomaly report is refused.
    expect(reportAnomaly(damaged, "a1", { title: "Otro", detail: "" }, ctx)).toEqual({ ok: false, error: "invalid_transition" })
  })

  it("un elemento operativo no genera parte de anomalía", () => {
    expect(reportAnomaly(inventory(), "a1", { title: "x", detail: "" }, ctx)).toEqual({ ok: false, error: "invalid_transition" })
  })
})
