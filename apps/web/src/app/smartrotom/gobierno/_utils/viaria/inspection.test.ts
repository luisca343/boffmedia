import { describe, expect, it } from "vitest"
import type { AssetState, Network } from "../../_types/viaria"
import { inspectScope } from "./inspection"
import { inventory } from "./__fixtures__/ensayo"

const withState = (net: Network, id: string, state: AssetState): Network => ({ ...net, assets: net.assets.map((a) => (a.id === id ? { ...a, state } : a)) })
const reported = (net: Network, assetId: string, state: "pending" | "resolved"): Network => ({
  ...net,
  issues: [...net.issues, { id: "p9", title: "Revisar", priority: "normal", segmentId: "s1", assetId, state, cutConfirmed: false, detail: "" }],
})

describe("inspección de una vía o un tramo", () => {
  it("revisa solo los elementos del tramo elegido", () => {
    expect(inspectScope(inventory(), { kind: "segment", segmentId: "s0" }).reviewed.map((a) => a.id)).toEqual(["a1"])
  })

  it("el ámbito de una carretera reúne todos sus tramos", () => {
    const ids = inspectScope(inventory(), { kind: "road", roadId: "costa" }).reviewed.map((a) => a.id)
    expect(ids.sort()).toEqual(["a1", "a2"])
  })

  it("un tramo sin nada registrado no inventa averías", () => {
    expect(inspectScope(inventory(), { kind: "segment", segmentId: "s6" })).toEqual({ reviewed: [], anomalies: [] })
  })

  it("lo retirado no se revisa", () => {
    expect(inspectScope(withState(inventory(), "a1", "removed"), { kind: "segment", segmentId: "s0" }).reviewed).toEqual([])
  })

  it("cada avería lleva su parte abierto, y un parte resuelto no cuenta", () => {
    const net = withState(inventory(), "a2", "missing")
    const issueOf = (n: Network) => inspectScope(n, { kind: "segment", segmentId: "s1" }).anomalies.map((a) => a.issueId)
    expect(issueOf(net)).toEqual([null])
    expect(issueOf(reported(net, "a2", "pending"))).toEqual(["p9"])
    expect(issueOf(reported(net, "a2", "resolved"))).toEqual([null])
  })
})
