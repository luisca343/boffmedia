import { describe, expect, it } from "vitest"
import type { Network, Node, Segment } from "../../_types/viaria"
import { announceableFor, armBearing, arrangeArms, isRoundaboutNode } from "./roundabout"
import { addCause } from "./causes"
import { ensayo } from "./__fixtures__/ensayo"

const ctx = { actor: "Luis", at: "2026-12-18T09:00:00Z", reason: "Prueba" }

const node = (id: string, x: number, z: number, extra: Partial<Node> = {}): Node => ({ id, name: id, code: id, roadId: "r1", at: { x, z }, advertised: true, roundabout: false, ...extra })
/** A straight arm from the hub along a direction, drawn with samples so the bearing comes from geometry. */
const arm = (id: string, from: string, to: string, dx: number, dz: number): Segment => ({
  id,
  roadId: "r1",
  from,
  to,
  length: 20,
  samples: [
    { x: 0, z: 0 },
    { x: dx / 2, z: dz / 2 },
    { x: dx, z: dz },
  ],
})

/** A hub at the origin with four arms: east (entry in the tests), north, west and south. */
function crossroads(): Network {
  const base = ensayo()
  const nodes = [node("hub", 0, 0, { roundabout: true }), node("e", 40, 0), node("n", 0, -40), node("w", -40, 0), node("s", 0, 40)]
  const segments = [arm("se", "hub", "e", 40, 0), arm("sn", "hub", "n", 0, -40), arm("sw", "hub", "w", -40, 0), arm("ss", "hub", "s", 0, 40)]
  return {
    ...base,
    roads: [{ id: "r1", code: "W-34", name: "Costa", category: "nacional", owner: "teras", requestedSpeed: 60 }],
    nodes,
    segments,
    causes: [],
    assets: [],
    signs: [],
    issues: [],
    works: [],
    roundabouts: [{ id: "rd1", nodeId: "hub", arms: segments.map((s) => ({ segmentId: s.id, open: true, announcedNodeId: null })) }],
  }
}

describe("rotondas: orden de brazos", () => {
  it("cuenta las salidas en sentido de circulación desde el brazo de entrada", () => {
    const arms = arrangeArms(crossroads(), "rd1", "se")
    expect(arms?.map((a) => [a.segmentId, a.entry, a.exit])).toEqual([
      ["se", true, null],
      ["sn", false, 1],
      ["sw", false, 2],
      ["ss", false, 3],
    ])
  })

  it("un brazo cerrado o con corte sigue contando en su posición", () => {
    let net = crossroads()
    const closed = addCause(net, { segmentId: "sn", kind: "manual", direction: "both", reason: "Obra", sourceId: null }, ctx)
    if (!closed.ok) throw new Error("setup")
    net = closed.network
    const arms = arrangeArms(net, "rd1", "se")
    expect(arms?.find((a) => a.segmentId === "sn")?.exit).toBe(1)
    expect(arms?.find((a) => a.segmentId === "sn")?.status).toBe("closed")
    expect(arms?.filter((a) => !a.entry)).toHaveLength(3)
  })

  it("la dirección se lee de la geometría trazada, no de la posición del nodo de destino", () => {
    const seg = arm("x", "hub", "far", 0, -30)
    const bearing = armBearing(seg, "hub")
    expect(bearing).toBeCloseTo(-Math.PI / 2)
  })

  it("el sentido inverso del trazado se corrige cuando el brazo termina en la rotonda", () => {
    const seg: Segment = { id: "x", roadId: "r1", from: "far", to: "hub", length: 20, samples: [{ x: 0, z: -30 }, { x: 0, z: 0 }] }
    expect(armBearing(seg, "hub")).toBeCloseTo(-Math.PI / 2)
  })

  it("un brazo sin geometría legible cae a la posición del nodo, sin romper el orden", () => {
    const net = crossroads()
    net.segments = net.segments.map((s) => (s.id === "sn" ? { ...s, samples: [{ x: 0, z: 0 }] } : s))
    const arms = arrangeArms(net, "rd1", "se")
    expect(arms?.find((a) => a.segmentId === "sn")?.bearing).toBeCloseTo(-Math.PI / 2)
  })

  it("respeta junctionType y usa el grupo solo cuando el campo no existe", () => {
    expect(isRoundaboutNode("roundabout", "")).toBe(true)
    expect(isRoundaboutNode("junction", "circle")).toBe(false)
    expect(isRoundaboutNode(undefined, "circle")).toBe(true)
    expect(isRoundaboutNode(undefined, "")).toBe(false)
  })
})

describe("rotondas: destino anunciado", () => {
  it("no ofrece nodos ocultos, ni la propia rotonda, ni nodos sin ruta por el brazo", () => {
    const net = crossroads()
    net.nodes = net.nodes.map((n) => (n.id === "n" ? { ...n, advertised: false } : n))
    const ids = announceableFor(net, "rd1", "se").map((n) => n.id)
    expect(ids).toContain("e")
    expect(ids).not.toContain("n")
    expect(ids).not.toContain("hub")
  })

  it("un nodo al que el brazo no llega sin otra vía queda excluido", () => {
    const net = crossroads()
    net.segments = net.segments.filter((s) => s.id !== "sw") // "w" now only joins through nothing
    net.nodes = net.nodes.map((n) => (n.id === "w" ? { ...n, advertised: true } : n))
    expect(announceableFor(net, "rd1", "se").map((n) => n.id)).not.toContain("w")
  })
})
