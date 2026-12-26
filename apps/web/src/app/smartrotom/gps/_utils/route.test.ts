import { describe, expect, it } from "vitest"
import type { TripStep } from "@/services/mcef/roads/trip"
import { headingOf, routeLine, stepAfter, travelTime } from "./route"
import { guideLine } from "./guide"

describe("the line of a route", () => {
  it("is the network path alone, or with the leg on foot at its end", () => {
    expect(routeLine({ path: [0, 0, 10, 0] })).toEqual([{ x: 0, z: 0 }, { x: 10, z: 0 }])
    expect(routeLine({ path: [0, 0, 10, 0], walk: { x: 10, z: 6, distance: 6 } }).at(-1)).toEqual({ x: 10, z: 6 })
  })
  it("tells the heading past the first few blocks", () => {
    expect(headingOf([{ x: 0, z: 0 }, { x: 2, z: 0 }, { x: 2, z: 40 }])).toBeCloseTo(87.1, 0)
    expect(headingOf([{ x: 0, z: 0 }])).toBeUndefined()
    expect(headingOf([])).toBeUndefined()
  })
})

it("writes the time in seconds, then in minutes", () => {
  expect([travelTime(0), travelTime(90), travelTime(1500), travelTime(5500)]).toEqual([
    { value: 1, unit: "s" },
    { value: 4, unit: "s" },
    { value: 1, unit: "min" },
    { value: 4, unit: "min" },
  ])
})

it("finds the step after the one on the sign", () => {
  const step = (kind: TripStep["kind"], at: number): TripStep => ({ kind, at, run: 0, code: null, toward: "" })
  const steps = [step("depart", 0), step("roundabout", 313), step("right", 600), step("arrive", 800)]
  expect(stepAfter(steps, { state: "ready", maneuver: "roundabout", distance: 300 })?.kind).toBe("right")
  expect(stepAfter(steps, { state: "ready", maneuver: "straight", distance: 90 })?.kind).toBe("roundabout")
  expect(stepAfter(steps, { state: "ready", maneuver: "arrive", distance: 40 })).toBeNull()
  expect(stepAfter(null, { state: "ready", maneuver: "left", distance: 40 })).toBeNull()
})

describe("guideLine", () => {
  it("reads semantic manoeuvres without parsing text", () => {
    expect(guideLine({ state: "ready", maneuver: "left", distance: 120, road: "N-25", toward: "Doku" })).toEqual({ kind: "maneuver", maneuver: "left", distance: 120, road: "N-25", toward: "Doku" })
    expect(guideLine({ state: "ready", maneuver: "roundabout", exit: 2 })).toMatchObject({ maneuver: "roundabout", exit: 2 })
  })
  it("does not pass the name of a junction off as a road", () => {
    expect(guideLine({ state: "ready", maneuver: "straight", distance: 240, road: "J9", toward: "Aoba" })).toEqual({ kind: "maneuver", maneuver: "straight", distance: 240, toward: "Aoba" })
  })
  it("keeps the other states apart", () => {
    expect(guideLine({ state: "arrived", maneuver: "arrive" })).toEqual({ kind: "arrived" })
    expect(guideLine({ state: "walk" })).toEqual({ kind: "walk" })
    expect(guideLine({ state: "ready" })).toEqual({ kind: "ready" })
    for (const state of ["offRoad", "closed", "noRoute", "waiting"] as const) expect(guideLine({ state })).toEqual({ kind: "trouble", state })
  })
})
