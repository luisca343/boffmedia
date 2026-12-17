// The recorrido of the sample, driven through the same pure reducers the Conservación view calls.
import { describe, expect, it } from "vitest"
import type { Network, ViariaResult } from "@/app/smartrotom/gobierno/_types/viaria"
import { isPassable } from "@/app/smartrotom/gobierno/_utils/viaria/causes"
import { planTrip } from "@/app/smartrotom/gobierno/_utils/viaria/network"
import { segmentStatus } from "@/app/smartrotom/gobierno/_utils/viaria/status"
import { GB_DEMO } from "./gb-demo"
import { RECORRIDO_STEPS, RECORRIDO_WORK } from "./gb-recorrido"

const SEED = GB_DEMO.network
const { from: FROM, to: TO } = GB_DEMO.scenario

function step(net: Network, id: "start" | "cut" | "finish"): Network {
  const s = RECORRIDO_STEPS.find((x) => x.id === id)
  if (!s) throw new Error(`paso ${id}`)
  const r: ViariaResult = s.run(net)
  if (!r.ok) throw new Error(`${id}: ${r.error}`)
  return r.network
}

const trip = (net: Network) => {
  const plan = planTrip(net, FROM, TO)
  if (plan.state !== "ready") throw new Error(plan.state)
  return plan.trip
}

describe("recorrido de la muestra", () => {
  const work = SEED.works.find((w) => w.id === RECORRIDO_WORK)
  const segment = work?.segmentId ?? ""

  it("la muestra arranca con la obra programada y sin cierre propio", () => {
    expect(work?.state).toBe("scheduled")
    expect(SEED.causes.some((c) => c.sourceId === RECORRIDO_WORK)).toBe(false)
  })

  it("1 · iniciar la obra cierra el tramo y cambia el itinerario y la primera indicación", () => {
    const before = trip(SEED)
    const net = step(SEED, "start")
    expect(segmentStatus(net, segment)).toBe("closed")
    const after = trip(net)
    expect(after.distance).not.toBe(before.distance)
    expect(after.segmentIds).not.toContain(segment)
    expect(net.audit.at(-1)?.action).toBe("work.active")
    expect(net.version).toBe(SEED.version + 1)
  })

  it("2 · el corte físico es independiente: otra causa con su propio origen", () => {
    const started = step(SEED, "start")
    const cut = step(started, "cut")
    const cause = cut.causes.find((c) => c.kind === "cut" && c.segmentId === segment)
    expect(cause).toBeDefined()
    expect(cause?.sourceId).not.toBe(RECORRIDO_WORK)
    expect(segmentStatus(cut, segment)).toBe("cut")
  })

  it("3 · finalizar la obra retira solo su cierre y el corte prevalece", () => {
    const net = step(step(step(SEED, "start"), "cut"), "finish")
    expect(net.causes.some((c) => c.kind === "work" && c.sourceId === RECORRIDO_WORK)).toBe(false)
    expect(net.causes.some((c) => c.kind === "cut" && c.segmentId === segment)).toBe(true)
    expect(isPassable(net, segment, "ab")).toBe(false)
    expect(segmentStatus(net, segment)).toBe("cut")
    expect(net.audit.at(-1)?.action).toBe("work.finished")
  })

  it("el historial conserva las tres transiciones en orden de versión", () => {
    const net = step(step(step(SEED, "start"), "cut"), "finish")
    const tail = net.audit.slice(-3).map((e) => e.action)
    expect(tail).toEqual(["work.active", "issue.report", "work.finished"])
  })

  it("la muestra original no cambia: cada paso devuelve una red nueva", () => {
    const version = SEED.version
    step(SEED, "start")
    expect(SEED.version).toBe(version)
  })
})
