import { describe, expect, it } from "vitest"
import type { ActionContext, Network } from "../../_types/viaria"
import { inspectScope, scopeKey } from "./inspection"
import { changeAssetState } from "./edit"
import { inventory } from "./__fixtures__/ensayo"

const ctx: ActionContext = { actor: "Luis", at: "2026-12-18T09:00:00Z" }

function damaged(net: Network, id: string): Network {
  const r = changeAssetState(net, id, "damaged", ctx, { title: `Elemento ${id}`, detail: "" })
  if (!r.ok) throw new Error(r.error)
  return r.network
}

describe("inspección de un ámbito", () => {
  it("revisa solo los elementos del tramo elegido", () => {
    const result = inspectScope(inventory(), { kind: "segment", segmentId: "s0" })
    expect(result?.reviewed.map((a) => a.id)).toEqual(["a1"])
  })

  it("una zona sin elementos devuelve el ámbito vacío y no una ausencia", () => {
    const result = inspectScope(inventory(), { kind: "segment", segmentId: "s6" })
    expect(result?.reviewed).toEqual([])
    expect(result?.anomalies).toEqual([])
  })

  it("separa las anomalías con parte de las que no tienen", () => {
    const net = damaged(inventory(), "a2")
    const result = inspectScope(net, { kind: "segment", segmentId: "s1" })
    expect(result?.anomalies).toHaveLength(1)
    expect(result?.anomalies[0].reported).toBe(true)
  })

  it("un tramo que no existe no produce resultado", () => {
    expect(inspectScope(inventory(), { kind: "segment", segmentId: "nope" })).toBeNull()
  })

  it("el ámbito de una carretera reúne todos sus tramos", () => {
    const result = inspectScope(inventory(), { kind: "road", roadId: "costa" })
    expect(result?.reviewed.map((a) => a.id).sort()).toEqual(["a1", "a2"])
    expect(scopeKey({ kind: "road", roadId: "costa" })).toBe("road:costa")
  })
})
