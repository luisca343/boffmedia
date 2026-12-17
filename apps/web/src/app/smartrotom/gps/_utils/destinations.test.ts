import { describe, expect, it } from "vitest"
import type { RoadView } from "@/services/mcef/mcefApi"
import { buildDestinations } from "./destinations"

const network: Pick<RoadView, "version" | "nodes"> = {
  version: "v7",
  nodes: [
    { cell: { x: 0, z: 0 }, label: "Villa", group: "", code: "", road: "R1", advertised: true },
    { cell: { x: 10, z: 0 }, label: "Cruce secreto", group: "", code: "", road: "R2", advertised: false },
    { cell: { x: 20, z: 0 }, label: "   ", group: "", code: "", road: "", advertised: true },
    { cell: { x: 30, z: 0 }, label: "Sur", group: "", code: "", road: "", advertised: true },
  ],
}

describe("buildDestinations", () => {
  it("lists only advertised nodes with a non-empty label", () => {
    const rows = buildDestinations({ network, markedVehicles: [], pending: null, vehicleMeta: "Mi vehículo" })
    expect(rows.filter((r) => r.kind === "node").map((r) => r.name)).toEqual(["Villa", "Sur"])
  })

  it("never lists a hidden node, even when it has a label", () => {
    const rows = buildDestinations({ network, markedVehicles: [], pending: null, vehicleMeta: "x" })
    expect(rows.some((r) => r.name === "Cruce secreto")).toBe(false)
  })

  it("keeps the node index and network version in the request", () => {
    const rows = buildDestinations({ network, markedVehicles: [], pending: null, vehicleMeta: "x" })
    expect(rows.find((r) => r.name === "Sur")?.request).toEqual({ kind: "node", version: "v7", index: 3 })
  })

  it("adds marked vehicles as private rows, before the public nodes", () => {
    const rows = buildDestinations({
      network,
      markedVehicles: [{ ref: "a".repeat(24), model: "Camaro" }],
      pending: null,
      vehicleMeta: "Mi vehículo",
    })
    expect(rows[0]).toMatchObject({ kind: "vehicle", name: "Camaro", meta: "Mi vehículo", request: { kind: "vehicle", ref: "a".repeat(24) } })
  })

  it("adds the pending destination once even when it is also marked", () => {
    const ref = "b".repeat(24)
    const rows = buildDestinations({
      network: null,
      markedVehicles: [{ ref, model: "Hippo" }],
      pending: { ref, model: "Hippo" },
      vehicleMeta: "Mi vehículo",
    })
    expect(rows.filter((r) => r.kind === "vehicle")).toHaveLength(1)
  })

  it("shows the pending vehicle even when it is not marked", () => {
    const rows = buildDestinations({
      network: null,
      markedVehicles: [],
      pending: { ref: "c".repeat(24), model: "Hippo" },
      vehicleMeta: "Mi vehículo",
    })
    expect(rows).toHaveLength(1)
    expect(rows[0].name).toBe("Hippo")
  })

  it("lists no nodes while the network is unknown", () => {
    expect(buildDestinations({ network: null, markedVehicles: [], pending: null, vehicleMeta: "x" })).toEqual([])
  })
})
