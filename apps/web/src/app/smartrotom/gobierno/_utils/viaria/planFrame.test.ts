import { describe, expect, it } from "vitest"
import type { Network } from "../../_types/viaria"
import { fitPlan, NAME_SIZE, namePlace, platePoint } from "./planFrame"

const PAD = 34
const insets = { top: PAD, right: PAD, bottom: PAD, left: PAD }

/** The in-game test network of SL8 (17-12-2026), simplified: the names that were cut at the edge of 854 × 480. */
function net(): Network {
  const node = (id: string, name: string, x: number, z: number) => ({ id, name, code: "", at: { x, z }, advertised: true, roundabout: false })
  const seg = (id: string, from: string, to: string, roadId: string, a: { x: number; z: number }, b: { x: number; z: number }) => ({
    id,
    roadId,
    from,
    to,
    length: Math.round(Math.hypot(b.x - a.x, b.z - a.z)),
    samples: [a, b],
  })
  const at = { villa: { x: -400, z: 0 }, mirador: { x: 0, z: 80 }, paso: { x: 0, z: -60 }, puente: { x: 30, z: -60 }, sierra: { x: 160, z: 10 } }
  return {
    version: 1,
    roads: [
      { id: "r1", code: "cross", name: "Cruce" },
      { id: "r2", code: "bridge", name: "Puente" },
    ],
    nodes: [
      node("n0", "Villa Oeste", at.villa.x, at.villa.z),
      node("n1", "Mirador", at.mirador.x, at.mirador.z),
      node("n2", "Paso Norte", at.paso.x, at.paso.z),
      node("n3", "Puente", at.puente.x, at.puente.z),
      node("n4", "Sierra", at.sierra.x, at.sierra.z),
    ],
    segments: [
      seg("s0", "n0", "n1", "r1", at.villa, at.mirador),
      seg("s1", "n2", "n3", "r2", at.paso, at.puente),
      seg("s2", "n3", "n4", "r2", at.puente, at.sierra),
      seg("s3", "n1", "n2", "r1", at.mirador, at.paso),
    ],
    causes: [],
    roundabouts: [],
    assets: [],
    signs: [],
    issues: [],
    works: [],
    audit: [],
  } as unknown as Network
}

const nameOf = (n: Network["nodes"][number]) => n.name

/** Left and right edge of every name on the frame, drawn as PlanoMap draws it. */
function nameEdges(n: Network, width: number, height: number) {
  const fit = fitPlan({ net: n, nameOf, width, height, insets })
  return n.nodes.map((node) => {
    const p = namePlace(node, n)
    const x = width / 2 + (node.at.x - fit.centre.x) * fit.scale + p.dx
    const w = node.name.length * NAME_SIZE * 0.5
    const left = p.anchor === "start" ? x : p.anchor === "end" ? x - w : x - w / 2
    return { name: node.name, left, right: left + w }
  })
}

describe("fitPlan", () => {
  it.each([
    ["the in-game window", 1060],
    ["the desktop workspace", 990],
    ["a narrow column", 520],
  ])("keeps every name inside the frame in %s", (_, width) => {
    for (const e of nameEdges(net(), width, 640)) {
      expect(e.left, e.name).toBeGreaterThanOrEqual(PAD - 1)
      expect(e.right, e.name).toBeLessThanOrEqual(width - PAD + 1)
    }
  })

  it("uses more of a wider frame", () => {
    const narrow = fitPlan({ net: net(), nameOf, width: 520, height: 640, insets })
    const wide = fitPlan({ net: net(), nameOf, width: 1060, height: 640, insets })
    expect(wide.scale).toBeGreaterThan(narrow.scale)
  })

  it("keeps the plan out of a wider inset on one side, such as the zoom buttons", () => {
    const n = net()
    const right = { ...insets, right: 200 }
    const fit = fitPlan({ net: n, nameOf, width: 1060, height: 640, insets: right })
    const xOf = (x: number) => 1060 / 2 + (x - fit.centre.x) * fit.scale
    for (const node of n.nodes) expect(xOf(node.at.x), node.name).toBeLessThanOrEqual(1060 - 200)
  })

  it("has a frame for an empty network", () => {
    const empty = { ...net(), nodes: [], segments: [] }
    expect(fitPlan({ net: empty, nameOf, width: 990, height: 640, insets })).toEqual({ scale: 1, centre: { x: 0, z: 0 } })
  })
})

describe("platePoint", () => {
  it("puts the plate of a road on its longest open stretch, not between two close junctions", () => {
    const n = net()
    const fit = fitPlan({ net: n, nameOf, width: 1060, height: 640, insets })
    const p = platePoint(n, "r2", fit.scale)
    // Paso Norte – Puente is 30 blocks long: its middle sits on both names. Puente – Sierra has room.
    expect(p).not.toBeNull()
    expect(p!.x).toBeGreaterThan(60)
  })

  it("has no plate for a road without segments", () => {
    expect(platePoint(net(), "nope", 1)).toBeNull()
  })
})
