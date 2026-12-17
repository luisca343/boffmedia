import { describe, expect, it } from "vitest"
import type { RoadView } from "@/services/mcef/mcefApi"
import { navigate, directDistance, travelSeconds } from "./roadGuide"

function sample(): RoadView {
  return {
    version: "v1",
    nodes: [
      [0, 0],
      [100, 0],
      [100, 50],
    ].map(([x, z]) => ({
      cell: { x, z },
      label: String(x),
      group: "",
      road: "",
      code: "",
      advertised: true,
    })),
    links: [
      {
        a: 0,
        b: 1,
        length: 100,
        closed: false,
        broken: false,
        path: [0, 0, 50, 0, 100, 0],
      },
      {
        a: 1,
        b: 2,
        length: 50,
        closed: false,
        broken: false,
        path: [100, 0, 100, 50],
      },
    ],
  }
}

describe("road guide", () => {
  it("uses only the remaining section and turns in Minecraft coordinates", () => {
    const view = sample()
    expect(navigate(view, { x: 25, z: 3 }, 2)).toMatchObject({
      distance: 125,
      remaining: 75,
      turn: "right",
    })
    expect(navigate(view, { x: 99, z: 40 }, 0)).toMatchObject({
      distance: 140,
      remaining: 40,
      turn: "left",
    })
    expect(navigate(view, { x: 25, z: 3 }, 0)).toMatchObject({
      distance: 25,
      turn: "arrive",
    })
    expect(view).toEqual(sample())
  })
  it("uses projected distance along curves rather than straight-line distance", () => {
    const view = sample()
    view.links[0].path = [0, 0, 0, -50, 100, -50, 100, 0]
    view.links[0].length = 200
    expect(navigate(view, { x: 70, z: -50 }, 1)).toMatchObject({
      distance: 80,
    })
    expect(navigate(view, { x: 70, z: -50 }, 0)).toMatchObject({
      distance: 120,
    })
  })
  it("respects closures and does not jump to a remote road", () => {
    const view = sample()
    view.links[1].closed = true
    expect(navigate(view, { x: 20, z: 0 }, 2).state).toBe("unreachable")
    expect(navigate(view, { x: 100, z: 40 }, 2).state).toBe("onClosed")
    expect(navigate(view, { x: 35, z: 25 }, 2).state).toBe("offRoad")
    view.links[0].broken = true
    expect(navigate(view, { x: 20, z: 0 }, 2).state).toBe("offRoad")
  })
  it("compares constant-speed estimates and measures the draft in plan view", () => {
    expect(travelSeconds(1000, 60)).toBe(60)
    expect(directDistance({ x: -30, z: 0 }, { x: 0, z: 40 })).toBe(50)
  })
})
