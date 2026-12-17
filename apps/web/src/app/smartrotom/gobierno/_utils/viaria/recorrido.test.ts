import { describe, expect, it } from "vitest"
import type { ActionContext, Network, ViariaResult } from "../../_types/viaria"
import { isPassable, removeCause, withoutCause } from "./causes"
import { confirmCut, resolveIssue } from "./issues"
import { planTrip, toRoadView, type Trip } from "./network"
import { segmentStatus } from "./status"
import { cancelWork, finishWork, pauseWork, startWork } from "./works"
import { ensayo } from "./__fixtures__/ensayo"

const ctx: ActionContext = { actor: "Luis", at: "2026-12-18T09:00:00Z" }
const TULIPAN = "tulipan"
const VILLA = "villa"

function ok(result: ViariaResult): Network {
  if (!result.ok) throw new Error(`esperaba éxito: ${result.error}`)
  return result.network
}
function trip(net: Network, from = TULIPAN, to = VILLA): Trip {
  const plan = planTrip(net, from, to)
  if (plan.state !== "ready") throw new Error(`sin ruta: ${plan.state}`)
  return plan.trip
}

describe("recorrido de la red de ensayo", () => {
  it("línea base: Tulipán → Villa Oeste pasa por la rotonda oculta", () => {
    const t = trip(ensayo())
    expect(t.distance).toBe(780)
    expect(t.nodeIds).toEqual([TULIPAN, "rotonda", VILLA])
    // The hidden junction carries no name: the first visible place is the next one on the route.
    expect(t.first.placeName).toBe("Villa Oeste")
    expect(t.first.distance).toBe(420)
  })

  it("una obra en curso cambia el conjunto de cierres y la ruta", () => {
    const net = ok(startWork(ensayo(), "w-1", ctx))
    expect(net.causes.some((c) => c.kind === "work" && c.segmentId === "s1")).toBe(true)
    const t = trip(net)
    expect(t.distance).toBe(1400)
    expect(t.nodeIds).toEqual([TULIPAN, "rotonda", "puente", "mirador", VILLA])
    expect(t.first.distance).toBe(420)
    expect(net.audit.at(-1)?.action).toBe("work.active")
  })

  it("al pausar la obra la ruta alterna se mantiene", () => {
    const net = ok(pauseWork(ok(startWork(ensayo(), "w-1", ctx)), "w-1", ctx))
    expect(trip(net).distance).toBe(1400)
  })

  it("finalizar la obra restaura la ruta corta y deja historial", () => {
    const net = ok(finishWork(ok(startWork(ensayo(), "w-1", ctx)), "w-1", ctx))
    expect(trip(net).distance).toBe(780)
    expect(net.audit.map((e) => e.action)).toEqual(["work.active", "work.finished"])
    expect(net.audit.map((e) => e.version)).toEqual([18, 19])
  })

  it("un corte independiente prevalece tras finalizar la obra del mismo tramo", () => {
    const base = ensayo()
    const withIssue: Network = {
      ...base,
      issues: [...base.issues, { id: "is-3", title: "Bache", priority: "high", segmentId: "s1", assetId: null, state: "review", cutConfirmed: false, detail: "" }],
    }
    const cut = ok(confirmCut(withIssue, "is-3", ctx))
    const done = ok(finishWork(ok(startWork(cut, "w-1", ctx)), "w-1", ctx))
    expect(isPassable(done, "s1", "ab")).toBe(false)
    expect(segmentStatus(done, "s1")).toBe("cut")
    // The detour still avoids the cut segment, so it stays 1400 blocks and never 780.
    expect(trip(done).distance).toBe(1400)
  })

  it("reabrir un cierre manual se previsualiza sin registrar nada", () => {
    const net = ensayo()
    expect(planTrip(net, "mirador", "faro").state).toBe("noRoute")
    // Faro's other road (s7) is cut, so the only way in is s6: reopening it alone makes Faro reachable.
    const preview = withoutCause(net, "mc-1")
    expect(planTrip(preview, "mirador", "faro").state).toBe("ready")
    expect(net.causes.some((c) => c.id === "mc-1")).toBe(true)
  })

  it("quitar la causa equivocada no levanta cierres ajenos", () => {
    const base = ensayo()
    const withSecond: Network = ok(
      removeCause(
        { ...base, causes: [...base.causes, { id: "mc-2", kind: "manual", segmentId: "s1", direction: "both", reason: "Obras", by: "Luis", sourceId: null }] },
        "mc-2",
        ctx,
      ),
    )
    expect(withSecond.causes.some((c) => c.id === "mc-1")).toBe(true)
    expect(isPassable(withSecond, "s6", "ab")).toBe(false)
  })

  it("el itinerario omite un tramo cuando se pide", () => {
    const plan = planTrip(ensayo(), TULIPAN, VILLA, { omitSegmentId: "s1" })
    expect(plan.state).toBe("ready")
    if (plan.state === "ready") expect(plan.trip.nodeIds).toEqual([TULIPAN, "rotonda", "puente", "mirador", VILLA])
  })

  it("sin ruta y origen igual a destino se informan por separado", () => {
    expect(planTrip(ensayo(), TULIPAN, "faro").state).toBe("noRoute")
    expect(planTrip(ensayo(), VILLA, VILLA).state).toBe("sameNode")
    expect(planTrip(ensayo(), "nope", VILLA).state).toBe("unknown")
  })

  it("la vista de red copia cierres y cortes con sus índices de enlace", () => {
    const graph = toRoadView(ensayo())
    const index = graph.segmentIds.indexOf("s7")
    expect(graph.view.links[index]).toMatchObject({ broken: true, closed: false })
    expect(graph.view.links[graph.segmentIds.indexOf("s6")]).toMatchObject({ closed: true, broken: false })
    // Hidden junction: no label leaks to the driver.
    expect(graph.view.nodes[graph.nodeIds.indexOf("rotonda")].label).toBe("")
  })

  it("resolver un parte no levanta el corte ni el cierre: Faro sigue sin ruta", () => {
    const net = ok(resolveIssue(ensayo(), "is-1", ctx))
    expect(isPassable(net, "s7", "ab")).toBe(false)
    expect(planTrip(net, "mirador", "faro").state).toBe("noRoute")
  })
})
