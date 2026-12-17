import { describe, expect, it } from "vitest"
import type { ActionContext, Network, ViariaResult } from "../../_types/viaria"
import { isPassable } from "./causes"
import { confirmCut, openIssueForAsset, resolveIssue, reopenIssue, reviewIssue } from "./issues"
import { cancelWork, finishWork, startWork } from "./works"
import { ensayo } from "./__fixtures__/ensayo"

const ctx: ActionContext = { actor: "Luis", at: "2026-12-18T09:00:00Z" }

function ok(result: ViariaResult): Network {
  if (!result.ok) throw new Error(`esperaba éxito: ${result.error}`)
  return result.network
}

describe("partes de incidencia", () => {
  it("pendiente, revisión y resolución en orden; reapertura vuelve a pendiente", () => {
    let net = ok(reviewIssue(ensayo(), "is-2", ctx))
    expect(net.issues.find((i) => i.id === "is-2")?.state).toBe("review")
    net = ok(resolveIssue(net, "is-2", ctx))
    expect(net.issues.find((i) => i.id === "is-2")?.state).toBe("resolved")
    net = ok(reopenIssue(net, "is-2", ctx))
    expect(net.issues.find((i) => i.id === "is-2")?.state).toBe("pending")
  })

  it("no se puede saltar la revisión", () => {
    expect(resolveIssue(ensayo(), "is-2", ctx)).toEqual({ ok: false, error: "invalid_transition" })
  })

  it("no se resuelve con una obra vinculada abierta", () => {
    const base = ensayo()
    const linked: Network = {
      ...base,
      issues: base.issues.map((i) => (i.id === "is-2" ? { ...i, state: "review" as const } : i)),
      works: [...base.works, { id: "w-2", title: "Reparar señal", segmentId: "s4", issueId: "is-2", closes: false, state: "scheduled", startDate: "2026-12-19", endDate: "2026-12-19", reason: "Reposición" }],
    }
    expect(resolveIssue(linked, "is-2", ctx)).toEqual({ ok: false, error: "blocked_by_work" })
    const cancelled = ok(cancelWork(linked, "w-2", ctx))
    expect(ok(resolveIssue(cancelled, "is-2", ctx)).issues.find((i) => i.id === "is-2")?.state).toBe("resolved")
  })

  it("resolver no repara el firme: el corte confirmado sigue", () => {
    // is-1 arrives already in review in the fixture.
    const net = ok(resolveIssue(ensayo(), "is-1", ctx))
    expect(net.issues.find((i) => i.id === "is-1")?.state).toBe("resolved")
    expect(isPassable(net, "s7", "ab")).toBe(false)
    expect(net.causes.some((c) => c.id === "cc-1")).toBe(true)
  })
})

describe("corte físico confirmado", () => {
  it("confirmar crea su propia causa de corte; no se duplica", () => {
    const net = ok(confirmCut(ensayo(), "is-2", ctx))
    expect(net.causes.find((c) => c.sourceId === "is-2")).toMatchObject({ kind: "cut", segmentId: "s4" })
    expect(isPassable(net, "s4", "ab")).toBe(false)
    expect(confirmCut(net, "is-2", ctx)).toEqual({ ok: false, error: "invalid_transition" })
  })

  it("un corte independiente prevalece cuando termina la obra del mismo tramo", () => {
    // Obra sobre s1 y corte confirmado en el mismo tramo, por un parte distinto.
    const base = ensayo()
    const withIssue: Network = {
      ...base,
      issues: [...base.issues, { id: "is-3", title: "Calzada hundida", priority: "high", segmentId: "s1", assetId: null, state: "review", cutConfirmed: false, detail: "Bache" }],
    }
    const cut = ok(confirmCut(withIssue, "is-3", ctx))
    const working = ok(startWork(cut, "w-1", ctx))
    const done = ok(finishWork(working, "w-1", ctx))
    expect(done.causes.filter((c) => c.segmentId === "s1").map((c) => c.kind)).toEqual(["cut"])
    expect(isPassable(done, "s1", "ab")).toBe(false)
  })
})

describe("aviso por activo", () => {
  it("un activo dañado reutiliza el parte abierto en vez de crear otro", () => {
    const base = ensayo()
    expect(openIssueForAsset(base, "a-1")).toBeNull()
    const withAsset: Network = {
      ...base,
      assets: [{ id: "a-1", kind: "guardrail", segmentId: "s2", at: 35, facing: "ab", state: "damaged", signId: null }],
      issues: [...base.issues, { id: "is-4", title: "Barrera deformada", priority: "normal", segmentId: "s2", assetId: "a-1", state: "pending", cutConfirmed: false, detail: "" }],
    }
    expect(openIssueForAsset(withAsset, "a-1")?.id).toBe("is-4")
  })
})
