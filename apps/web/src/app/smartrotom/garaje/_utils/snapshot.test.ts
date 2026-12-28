import { describe, expect, it } from "vitest"
import type { RoadGarage, RoadVehicle } from "@/services/mcef/mcefApi"
import { applyGarageRead, applyMarkResult } from "./snapshot"

function vehicle(ref: string, patch: Partial<RoadVehicle> = {}): RoadVehicle {
  return { ref, model: "Hippo", live: true, driving: false, marked: false, pinned: false, x: 0, z: 0, distance: 1, ...patch }
}

function garage(revision: string, vehicles: RoadVehicle[], patch: Partial<RoadGarage> = {}): RoadGarage {
  return { revision, synced: true, truncated: false, vehicles, ...patch }
}

describe("applyGarageRead", () => {
  it("keeps the previous object when the revision did not change", () => {
    const previous = garage("r1", [vehicle("a")])
    expect(applyGarageRead(previous, garage("r1", [vehicle("a")]))).toBe(previous)
  })

  it("shows a confirmed local mark even with the same fleet revision", () => {
    const start = garage("r1", [vehicle("a")], { history: ["Vespiquen 125"] })
    const marked = applyMarkResult(start, { ref: "a", marked: true, pinned: true, revision: "r1" })
    expect(applyGarageRead(start, marked)).toBe(marked)
    expect(marked.history).toEqual(start.history)
    expect(applyGarageRead(marked, start)).toBe(start)
  })

  it("takes the new read when the revision changed", () => {
    const next = garage("r2", [vehicle("a")])
    expect(applyGarageRead(garage("r1", []), next)).toBe(next)
  })

  it("takes the read when there was nothing yet", () => {
    const next = garage("r1", [])
    expect(applyGarageRead(null, next)).toBe(next)
  })
})

describe("applyMarkResult", () => {
  it("updates the marked vehicle and the revision", () => {
    const next = applyMarkResult(garage("r1", [vehicle("a"), vehicle("b")]), { ref: "a", marked: true, pinned: true, revision: "r2" })
    expect(next.revision).toBe("r2")
    expect(next.vehicles[0]).toMatchObject({ ref: "a", marked: true, pinned: true })
    expect(next.vehicles[1]).toMatchObject({ ref: "b", marked: false })
  })

  it("moves the single active marker away from the previous pinned vehicle", () => {
    const start = garage("r1", [vehicle("a", { marked: true, pinned: true }), vehicle("b", { marked: true })])
    const next = applyMarkResult(start, { ref: "b", marked: true, pinned: true, revision: "r2" })
    expect(next.vehicles.filter((v) => v.pinned).map((v) => v.ref)).toEqual(["b"])
  })
})
