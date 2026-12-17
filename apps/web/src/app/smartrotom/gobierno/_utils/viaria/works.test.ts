import { describe, expect, it } from "vitest"
import type { ActionContext, Network, ViariaResult } from "../../_types/viaria"
import { isClosed } from "./causes"
import { cancelWork, finishWork, pauseWork, resumeWork, startWork } from "./works"
import { segmentStatus } from "./status"
import { ensayo } from "./__fixtures__/ensayo"

const ctx: ActionContext = { actor: "Luis", at: "2026-12-18T09:00:00Z" }

function ok(result: ViariaResult): Network {
  if (!result.ok) throw new Error(`esperaba éxito: ${result.error}`)
  return result.network
}

describe("ciclo de obra y su causa propia", () => {
  it("iniciar añade solo su causa y conserva el cierre manual", () => {
    const net = ok(startWork(ensayo(), "w-1", ctx))
    expect(net.works.find((w) => w.id === "w-1")?.state).toBe("active")
    expect(net.causes.map((c) => c.id)).toEqual(["mc-1", "cc-1", "wc-1"])
    expect(net.causes.find((c) => c.id === "wc-1")).toMatchObject({ kind: "work", segmentId: "s1", sourceId: "w-1" })
    expect(isClosed(net, "s1", "ab")).toBe(true)
    expect(isClosed(net, "s6", "ab")).toBe(true)
  })

  it("pausar mantiene la causa y reanudar no la duplica", () => {
    const active = ok(startWork(ensayo(), "w-1", ctx))
    const paused = ok(pauseWork(active, "w-1", ctx))
    expect(paused.causes.filter((c) => c.kind === "work")).toHaveLength(1)
    expect(segmentStatus(paused, "s1")).toBe("paused")

    const resumed = ok(resumeWork(paused, "w-1", ctx))
    expect(resumed.works.find((w) => w.id === "w-1")?.state).toBe("active")
    expect(resumed.causes.filter((c) => c.kind === "work")).toHaveLength(1)
  })

  it("finalizar retira solo su causa; el cierre manual sigue", () => {
    const active = ok(startWork(ensayo(), "w-1", ctx))
    const done = ok(finishWork(active, "w-1", ctx))
    expect(done.works.find((w) => w.id === "w-1")?.state).toBe("finished")
    expect(done.causes.map((c) => c.id)).toEqual(["mc-1", "cc-1"])
    expect(isClosed(done, "s1", "ab")).toBe(false)
    expect(isClosed(done, "s6", "ab")).toBe(true)
  })

  it("cancelar desde programada o en pausa, nunca en curso", () => {
    const base = ensayo()
    const cancelled = ok(cancelWork(base, "w-1", ctx))
    expect(cancelled.works.find((w) => w.id === "w-1")?.state).toBe("cancelled")
    expect(cancelled.causes).toEqual(base.causes)

    const paused = ok(pauseWork(ok(startWork(base, "w-1", ctx)), "w-1", ctx))
    const fromPause = ok(cancelWork(paused, "w-1", ctx))
    expect(fromPause.causes.map((c) => c.id)).toEqual(["mc-1", "cc-1"])

    const active = ok(startWork(base, "w-1", ctx))
    expect(cancelWork(active, "w-1", ctx)).toEqual({ ok: false, error: "invalid_transition" })
  })

  it("programada no corta: pausar una programada es una transición inválida", () => {
    expect(pauseWork(ensayo(), "w-1", ctx)).toEqual({ ok: false, error: "invalid_transition" })
  })

  it("cada acción aplicada suma una versión y deja una entrada de auditoría con antes y después", () => {
    const net = ok(startWork(ensayo(), "w-1", ctx))
    expect(net.version).toBe(18)
    const entry = net.audit.at(-1)
    expect(entry).toMatchObject({ version: 18, actor: "Luis", action: "work.active", targetId: "w-1" })
    expect(entry?.changes).toEqual([
      { field: "state", before: "scheduled", after: "active" },
      { field: "closure", before: null, after: "work" },
    ])
    const next = ok(finishWork(net, "w-1", ctx))
    expect(next.version).toBe(19)
    expect(next.audit.map((e) => e.version)).toEqual([18, 19])
  })

  it("rechaza una versión antigua sin tocar la red", () => {
    const net = ensayo()
    expect(startWork(net, "w-1", ctx, 16)).toEqual({ ok: false, error: "stale_version" })
    expect(net.version).toBe(17)
  })

  it("una obra inexistente no produce cambios", () => {
    expect(startWork(ensayo(), "w-404", ctx)).toEqual({ ok: false, error: "not_found" })
  })
})
