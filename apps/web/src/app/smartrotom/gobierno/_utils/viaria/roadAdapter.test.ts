import { describe, expect, it } from "vitest"
import type { RoadCause, RoadLink, RoadNode, RoadView } from "@/services/mcef/mcefApi"
import { nodeIdOf, roadViewToMap, segmentIdOf } from "./roadAdapter"
import { planTrip, toRoadView } from "./network"

const node = (x: number, z: number, extra: Partial<RoadNode> = {}): RoadNode => ({
  cell: { x, z },
  label: `P${x}`,
  group: "A-1",
  code: "A1",
  road: "Autovia",
  advertised: true,
  ...extra,
})

const link = (a: number, b: number, extra: Partial<RoadLink> = {}): RoadLink => ({
  a,
  b,
  length: 40,
  closed: false,
  broken: false,
  path: [0, 0, 40, 0],
  ...extra,
})

const cause = (id: string, direction: RoadCause["direction"], kind = "manual"): RoadCause => ({ id, kind, direction, reason: "Obra", key: "0,0/s>40,0/w" })

describe("the road of a link", () => {
  const nodes = [node(0, 0, { group: "J9", road: "" }), node(40, 0, { group: "J4", road: "" })]
  const roadsOf = (links: RoadLink[], own = nodes) => {
    const { net } = roadViewToMap({ version: "v1", nodes: own, links })
    return [net.roads.map((r) => r.code), net.segments.map((s) => s.roadId)]
  }

  it("believes the link when the server tells it", () => {
    expect(roadsOf([link(0, 1, { via: "W-3" }), link(0, 1, { via: "" })])).toEqual([["W-3"], ["road:W-3", ""]])
  })

  it("never takes the inner name of a junction for a road", () => {
    expect(roadsOf([link(0, 1)])).toEqual([[], [""]])
    expect(roadsOf([link(0, 1)], [node(0, 0), nodes[1]])).toEqual([["A-1"], ["road:A-1"]])
  })
})

describe("roadViewToMap with causes (SL5 server)", () => {
  const view: RoadView = {
    version: "v4",
    revision: 7,
    nodes: [node(0, 0), node(40, 0), node(80, 0, { junctionType: "roundabout", advertised: false, label: "", code: "", group: "" })],
    links: [
      link(0, 1, { key: "0,0/s>40,0/w", closed: true, causes: [cause("cause:1", "AB"), cause("cause:2", "both", "work")] }),
      link(1, 2, { causes: [] }),
    ],
  }

  it("maps X/Z, names, road codes, revision and the causes with their direction", () => {
    const map = roadViewToMap(view)
    expect(map.revision).toBe(7)
    expect(map.causes).toBe(true)
    expect(map.net.version).toBe(7)
    expect(map.net.nodes[0]).toMatchObject({ id: nodeIdOf(0), name: "P0", code: "A1", at: { x: 0, z: 0 }, advertised: true, roundabout: false })
    expect(map.net.roads).toEqual([{ id: "road:A-1", code: "A-1", name: "Autovia", category: "rural", owner: "teras", requestedSpeed: null }])
    const seg = map.net.segments[0]
    expect(seg).toMatchObject({ id: segmentIdOf(0), from: nodeIdOf(0), to: nodeIdOf(1), length: 40, roadId: "road:A-1" })
    expect(seg.samples).toEqual([{ x: 0, z: 0 }, { x: 40, z: 0 }])
  })

  it("keeps each cause with its own id, kind and direction, mapped to the domain orientation", () => {
    const map = roadViewToMap(view)
    expect(map.net.causes).toEqual([
      { id: "cause:1", kind: "manual", segmentId: segmentIdOf(0), direction: "ab", reason: "Obra", by: "", sourceId: null },
      { id: "cause:2", kind: "work", segmentId: segmentIdOf(0), direction: "both", reason: "Obra", by: "", sourceId: null },
    ])
  })

  it("publishes the key of a link from the link or from its causes", () => {
    const map = roadViewToMap(view)
    expect(map.keys.get(segmentIdOf(0))).toBe("0,0/s>40,0/w")
    expect(map.keys.has(segmentIdOf(1))).toBe(false)
  })

  it("hides the name of a hidden junction and marks roundabouts", () => {
    const map = roadViewToMap(view)
    expect(map.net.nodes[2]).toMatchObject({ name: "", advertised: false, roundabout: true, roadId: "" })
    expect(map.net.roundabouts).toEqual([{ id: "rb:n2", nodeId: "n2", arms: [{ segmentId: "s1", open: true, announcedNodeId: null }] }])
  })

  it("reads a roundabout arm as closed when a cause applies to it", () => {
    const withArm: RoadView = {
      ...view,
      nodes: [...view.nodes.slice(0, 2), node(80, 0, { junctionType: "roundabout" })],
      links: [link(0, 1, { causes: [] }), link(1, 2, { closed: true, causes: [cause("cause:1", "both")] })],
    }
    const map = roadViewToMap(withArm)
    expect(map.net.roundabouts[0].arms).toEqual([{ segmentId: "s1", open: false, announcedNodeId: null }])
  })

  it("maps an unknown cause kind to legacy so a reopening never removes it", () => {
    const odd: RoadView = { ...view, links: [link(0, 1, { causes: [cause("cause:x", "both", "novedad")] })] }
    expect(roadViewToMap(odd).net.causes[0].kind).toBe("legacy")
  })

  it("plans a trip that respects the direction of a one-way cause", () => {
    const map = roadViewToMap({
      version: "v1",
      revision: 1,
      nodes: [node(0, 0), node(40, 0), node(80, 0)],
      links: [link(0, 1, { closed: true, causes: [cause("cause:1", "AB")] }), link(1, 2)],
    })
    // An AB-only cause blocks the trip from node 0 to node 1, but not the way back.
    expect(planTrip(map.net, nodeIdOf(0), nodeIdOf(2)).state).toBe("noRoute")
    const back = planTrip(map.net, nodeIdOf(2), nodeIdOf(0))
    expect(back.state).toBe("ready")
    expect(toRoadView(map.net).view.links[0].causes?.map((c) => c.direction)).toEqual(["AB"])
  })
})

describe("roadViewToMap links each work or incident cause to its source", () => {
  const withReason = (id: string, kind: string, reason: string): RoadCause => ({ id, kind, direction: "both", reason, key: "0,0/s>40,0/w" })
  const view = (causes: RoadCause[]): RoadView => ({
    version: "v4",
    revision: 3,
    nodes: [node(0, 0), node(40, 0)],
    links: [link(0, 1, { key: "0,0/s>40,0/w", closed: causes.length > 0, causes })],
  })

  it("reads the work id from the marker Roads keeps in the reason, so finishing the work finds its cause", () => {
    const map = roadViewToMap(view([withReason("cause:9", "work", "obra #1 · Prueba SL8")]))
    expect(map.net.causes[0]).toMatchObject({ id: "cause:9", kind: "work", sourceId: "1" })
  })

  it("reads the incident id of a confirmed cut", () => {
    const map = roadViewToMap(view([withReason("cause:4", "cut", "parte #4 · Firme roto")]))
    expect(map.net.causes[0]).toMatchObject({ kind: "cut", sourceId: "4" })
  })

  it("never links a hand-made or reasonless cause, even when its text quotes a work", () => {
    const map = roadViewToMap(view([withReason("cause:m", "manual", "obra #1 · copiado"), withReason("cause:p", "work", "")]))
    expect(map.net.causes.map((c) => c.sourceId)).toEqual([null, null])
  })
})

describe("roadViewToMap without causes (server before SL5)", () => {
  const oldView: RoadView = {
    version: "v9",
    nodes: [node(0, 0), node(40, 0)],
    links: [link(0, 1, { closed: true }), link(0, 1, { closed: false })],
  }

  it("reads a closed link as one legacy cause that shuts both ways", () => {
    const map = roadViewToMap(oldView)
    expect(map.causes).toBe(false)
    expect(map.revision).toBe(0)
    expect(map.net.causes).toEqual([{ id: "legacy:s0", kind: "legacy", segmentId: "s0", direction: "both", reason: "", by: "", sourceId: null }])
  })

  it("has no key for any link, so no restriction op can name it", () => {
    expect(roadViewToMap(oldView).keys.size).toBe(0)
  })

  it("leaves an open link with no cause at all", () => {
    expect(roadViewToMap(oldView).net.causes.filter((c) => c.segmentId === "s1")).toEqual([])
  })
})

describe("roadViewToMap with a broken link (inspection cut)", () => {
  const base: RoadView = {
    version: "v5",
    revision: 3,
    nodes: [node(0, 0), node(40, 0), node(80, 0)],
    links: [link(0, 1, { broken: true, causes: [] }), link(1, 2, { broken: true, causes: [cause("cause:9", "both", "cut")] })],
  }

  it("maps broken to one cut cause, and does not duplicate a cut the server already names", () => {
    const map = roadViewToMap(base)
    const cuts = map.net.causes.filter((c) => c.kind === "cut")
    expect(cuts.map((c) => c.segmentId)).toEqual([segmentIdOf(0), segmentIdOf(1)])
    expect(cuts.find((c) => c.segmentId === segmentIdOf(1))?.id).toBe("cause:9")
  })

  it("leaves a link that is not broken without a cut", () => {
    const map = roadViewToMap({ ...base, links: [link(0, 1, { causes: [] })] })
    expect(map.net.causes.some((c) => c.kind === "cut")).toBe(false)
  })
})
