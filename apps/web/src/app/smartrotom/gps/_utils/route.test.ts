import { describe, expect, it } from "vitest"
import { destinationPoint, previewSeconds, routeLine } from "./route"
import { guideLine } from "./guide"

describe("route line", () => {
  it("draws the network path alone when the car is on the road", () => {
    expect(routeLine({ path: [0, 0, 10, 0] })).toEqual([0, 0, 10, 0])
    expect(destinationPoint({ path: [0, 0, 10, 0] })).toEqual({ x: 10, z: 0 })
  })

  it("appends the on-foot leg and ends the trip at the car", () => {
    const preview = { path: [0, 0, 10, 0], walk: { x: 10, z: 6, distance: 6 } }
    expect(routeLine(preview)).toEqual([0, 0, 10, 0, 10, 6])
    expect(destinationPoint(preview)).toEqual({ x: 10, z: 6 })
  })

  it("gives an indicative time from the distance", () => {
    expect(previewSeconds(90)).toBe(4)
    expect(previewSeconds(0)).toBe(0)
  })
})

describe("guideLine", () => {
  it("reads semantic maneuvers without parsing text", () => {
    expect(guideLine({ state: "ready", maneuver: "left", distance: 120, road: "Calle" })).toEqual({
      kind: "maneuver",
      maneuverKey: "left",
      distance: 120,
      road: "Calle",
    })
  })

  it("uses the exit form only with a reliable exit number", () => {
    expect(guideLine({ state: "ready", maneuver: "roundabout", exit: 2 })).toMatchObject({ maneuverKey: "roundaboutExit" })
    expect(guideLine({ state: "ready", maneuver: "roundabout" })).toMatchObject({ maneuverKey: "roundabout" })
  })

  it("maps the non-driving states to their keys", () => {
    expect(guideLine({ state: "arrived" })).toEqual({ kind: "state", key: "arrived" })
    expect(guideLine({ state: "offRoad" })).toEqual({ kind: "state", key: "offRoad" })
    expect(guideLine({ state: "noRoute" })).toEqual({ kind: "state", key: "noRoute" })
  })

  it("reads the walk leg as metres to go on foot", () => {
    expect(guideLine({ state: "walk", distance: 6.4 })).toEqual({ kind: "walk", distance: 6 })
  })
})
