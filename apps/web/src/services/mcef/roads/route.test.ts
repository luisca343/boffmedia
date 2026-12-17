import { describe, expect, it } from "vitest"
import type { RoadLink, RoadView } from "@/services/mcef/mcefApi"
import { passable, shortestRoute } from "./route"

/** A link with the fields a test does not care about set to a passable default. */
const bare = (extra: Partial<RoadLink>): RoadLink => ({ a: 0, b: 1, length: 10, closed: false, broken: false, path: [], ...extra })

// Three nodes in a line: 0 — 1 — 2, plus a longer detour 0 — 2 of length 50.
function view(links: Partial<RoadLink>[] = []): RoadView {
  const base: RoadLink[] = [
    { a: 0, b: 1, length: 10, closed: false, broken: false, path: [0, 0, 10, 0] },
    { a: 1, b: 2, length: 10, closed: false, broken: false, path: [10, 0, 20, 0] },
    { a: 0, b: 2, length: 50, closed: false, broken: false, path: [0, 0, 20, 30] },
  ]
  const nodes = [0, 1, 2].map((i) => ({ cell: { x: i * 10, z: 0 }, label: `N${i}`, group: "", code: "", road: "", advertised: true }))
  return { version: "v1", nodes, links: base.map((l, i) => ({ ...l, ...links[i] })) }
}

describe("passable without causes (server before SL5)", () => {
  it("shuts a closed or broken link both ways, as before", () => {
    const closed = bare({ closed: true })
    const broken = bare({ broken: true })
    for (const travel of ["AB", "BA"] as const) {
      expect(passable(closed, travel)).toBe(false)
      expect(passable(broken, travel)).toBe(false)
    }
  })

  it("keeps an open link open both ways", () => {
    const open = bare({})
    expect(passable(open, "AB")).toBe(true)
    expect(passable(open, "BA")).toBe(true)
  })
})

describe("passable with causes (direction-aware)", () => {
  const withCauses = (direction: "both" | "AB" | "BA") =>
    bare({ closed: true, causes: [{ id: "cause:1", kind: "manual", direction, reason: "" }] })

  it("a one-way AB cause blocks only the AB travel", () => {
    expect(passable(withCauses("AB"), "AB")).toBe(false)
    expect(passable(withCauses("AB"), "BA")).toBe(true)
  })

  it("a one-way BA cause blocks only the BA travel", () => {
    expect(passable(withCauses("BA"), "BA")).toBe(false)
    expect(passable(withCauses("BA"), "AB")).toBe(true)
  })

  it("a both-way cause blocks either travel", () => {
    expect(passable(withCauses("both"), "AB")).toBe(false)
    expect(passable(withCauses("both"), "BA")).toBe(false)
  })

  it("an empty causes list with closed set still blocks both ways", () => {
    const link = bare({ closed: true, causes: [] })
    expect(passable(link, "AB")).toBe(false)
    expect(passable(link, "BA")).toBe(false)
  })

  it("a broken link is never passable, whatever its causes", () => {
    const link = bare({ broken: true, causes: [] })
    expect(passable(link, "AB")).toBe(false)
  })
})

describe("shortestRoute respects the direction of each cause", () => {
  it("routes the usual way when no link has causes", () => {
    const route = shortestRoute(view(), 0, 2)
    expect(route).toEqual({ distance: 20, nodes: [0, 1, 2], links: [0, 1] })
  })

  it("keeps the old closed behaviour when causes are absent", () => {
    const route = shortestRoute(view([{ closed: true }]), 0, 2)
    expect(route).toEqual({ distance: 50, nodes: [0, 2], links: [2] })
  })

  it("an AB-only cause on the first link still lets the BA traffic use it", () => {
    const causes = [{ id: "cause:ab", kind: "work", direction: "AB" as const, reason: "" }]
    const forward = shortestRoute(view([{ closed: true, causes }]), 0, 2)
    expect(forward).toEqual({ distance: 50, nodes: [0, 2], links: [2] })
    const backward = shortestRoute(view([{ closed: true, causes }]), 2, 0)
    expect(backward).toEqual({ distance: 20, nodes: [2, 1, 0], links: [1, 0] })
  })

  it("a both-way cause removes the link in either direction", () => {
    const causes = [{ id: "cause:both", kind: "manual", direction: "both" as const, reason: "" }]
    expect(shortestRoute(view([{ closed: true, causes }]), 2, 0)).toEqual({ distance: 50, nodes: [2, 0], links: [2] })
  })

  it("omit still excludes one link", () => {
    expect(shortestRoute(view(), 0, 2, 2)).toEqual({ distance: 20, nodes: [0, 1, 2], links: [0, 1] })
  })
})
