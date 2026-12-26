import { describe, expect, it } from "vitest"
import type { RoadGarage, RoadVehicle } from "@/services/mcef/mcefApi"
import { buildFleet, groupFleet, serviceRefOf } from "./fleet"

const car = (over: Partial<RoadVehicle>): RoadVehicle => ({ ref: "r", model: "Kyundai Luxon", live: true, driving: false, marked: false, pinned: false, x: 1, z: 2, distance: 3, ...over })
const garage = (over: Partial<RoadGarage>): RoadGarage => ({ revision: "1", synced: true, truncated: false, vehicles: [], ...over })

describe("buildFleet", () => {
  it("lists a vehicle once, and its file wins over a reading left behind", () => {
    const fleet = buildFleet(garage({ vehicles: [car({ code: "A1" })], files: [{ model: "Kyundai Luxon", code: "A1", state: "STORED" }] }))
    expect(fleet.map((e) => [e.key, e.state])).toEqual([["A1", "stored"]])
  })

  it("keeps two files that share a chassis code apart", () => {
    const file = { model: "Isuzubat Elgyem", code: "D1", state: "REVIEW" as const, reason: "DUPLICATE" }
    expect(buildFleet(garage({ files: [file, file] })).map((e) => e.key)).toEqual(["D1", "D1#1"])
  })

  it("adds what others lent, and never a vehicle of the player's own", () => {
    const service = [
      { ref: "a", code: "A1", model: "Kyundai Luxon", state: "WORLD", owner: true, active: false },
      { ref: "b", code: "B2", model: "Vulpswagen Tauran", state: "WORLD", owner: false, active: false },
    ]
    const fleet = buildFleet(garage({ vehicles: [car({ code: "A1" })] }), service)
    expect(fleet.map((e) => [e.key, e.group, e.owned])).toEqual([["A1", "street", true], ["B2", "borrowed", false]])
  })

  it("works with an old Teras that sends neither codes nor files", () => {
    expect(buildFleet(garage({ vehicles: [car({ ref: "x" }), car({ ref: "y", live: false })] })).map((e) => [e.key, e.state])).toEqual([["x", "live"], ["y", "lastSeen"]])
  })
})

describe("groupFleet", () => {
  it("orders the headings and leaves out the empty ones", () => {
    const fleet = buildFleet(garage({ vehicles: [car({ code: "A1" })], files: [{ model: "m", code: "U", state: "UNKNOWN" }, { model: "m", code: "S", state: "RESERVED" }] }))
    expect(groupFleet(fleet).map((g) => g.group)).toEqual(["street", "stored", "review"])
  })
})

describe("serviceRefOf", () => {
  const row = (ref: string, code: string) => ({ ref, code, model: "m", state: "WORLD", owner: true, active: false })
  it("names a vehicle only when its code is unique", () => {
    expect(serviceRefOf([row("a", "A1"), row("b", "B2")], "B2")).toBe("b")
    expect(serviceRefOf([row("a", "A1"), row("b", "A1")], "A1")).toBeUndefined()
    expect(serviceRefOf([row("a", "A1")], undefined)).toBeUndefined()
  })
})
