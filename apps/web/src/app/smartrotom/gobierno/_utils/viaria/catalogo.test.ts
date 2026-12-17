import { describe, expect, it } from "vitest"
import { hasRoadErrors, normalizeRoadCode, roadFromDraft, roadTotals, validateRoadDraft, ROAD_CODE_MAX, ROAD_NAME_MAX, type RoadDraft } from "./roads"
import { ensayo, inventory } from "./__fixtures__/ensayo"
import { isClosed } from "./causes"
import { assetsAtSpot, assetsOnSegment, blocksFromA } from "./assets"
import { changeAssetState, saveRoad, setArmOpen, withdrawSign } from "./edit"
import type { ActionContext, Network } from "../../_types/viaria"
const REPORT = { title: "Parte de prueba", detail: "Parte abierto por la prueba." }

const ctx: ActionContext = { actor: "Luis", at: "2026-12-18T09:00:00Z", reason: "Revisión" }
const draft = (over: Partial<RoadDraft> = {}): RoadDraft => ({ code: "w-34", name: "Costa de Teras", category: "nacional", owner: "teras", speed: "60", ...over })

describe("carreteras: validación", () => {
  it("normaliza el código y acepta el límite de diez caracteres", () => {
    expect(normalizeRoadCode(" w-34 ")).toBe("W-34")
    const e = validateRoadDraft(draft({ code: "A".repeat(ROAD_CODE_MAX) }), ensayo().roads, null)
    expect(hasRoadErrors(e)).toBe(false)
    expect(validateRoadDraft(draft({ code: "A".repeat(ROAD_CODE_MAX + 1) }), [], null).code).toBe("tooLong")
  })

  it("el código es único tras normalizarlo, salvo la propia vía al editarla", () => {
    const roads = ensayo().roads
    const existing = roads[0]
    expect(validateRoadDraft(draft({ code: existing.code.toLowerCase() }), roads, null).code).toBe("duplicate")
    expect(validateRoadDraft(draft({ code: existing.code.toLowerCase() }), roads, existing.id).code).toBeUndefined()
  })

  it("el nombre es obligatorio y se limita a treinta y dos caracteres", () => {
    expect(validateRoadDraft(draft({ name: "  " }), [], null).name).toBe("required")
    expect(validateRoadDraft(draft({ name: "x".repeat(ROAD_NAME_MAX + 1) }), [], null).name).toBe("tooLong")
  })

  it("la velocidad solicitada es opcional y, si existe, entera entre 5 y 130", () => {
    expect(validateRoadDraft(draft({ speed: "" }), [], null).speed).toBeUndefined()
    expect(validateRoadDraft(draft({ speed: "4" }), [], null).speed).toBe("range")
    expect(validateRoadDraft(draft({ speed: "131" }), [], null).speed).toBe("range")
    expect(roadFromDraft(draft({ speed: "" }), "r9").requestedSpeed).toBeNull()
  })

  it("los totales de la vía salen de sus tramos", () => {
    const net = ensayo()
    const totals = roadTotals(net, "costa", (id) => isClosed(net, id, "ab"))
    expect(totals.count).toBe(net.segments.filter((s) => s.roadId === "costa").length)
    expect(totals.length).toBe(net.segments.filter((s) => s.roadId === "costa").reduce((a, s) => a + s.length, 0))
  })

  it("guardar una vía existente con otro nombre deja los tramos intactos", () => {
    const net = ensayo()
    const road = net.roads.find((r) => r.id === "costa")
    if (!road) throw new Error("fixture road")
    const result = saveRoad(net, { ...road, name: "Costa renombrada" }, ctx, net.version)
    if (!result.ok) throw new Error("save failed")
    expect(result.network.segments).toEqual(net.segments)
    expect(result.network.version).toBe(net.version + 1)
  })
})

describe("inventario: estados y partes", () => {
  it("un elemento dañado abre un único parte, aunque se repita el cambio", () => {
    const net = inventory()
    const asset = net.assets.find((a) => a.state === "operational")
    if (!asset) throw new Error("fixture asset")
    const first = changeAssetState(net, asset.id, "damaged", ctx, REPORT)
    if (!first.ok) throw new Error("first")
    const opened = first.network.issues.length - net.issues.length
    expect(opened).toBe(1)
    const back = changeAssetState(first.network, asset.id, "operational", ctx, REPORT)
    if (!back.ok) throw new Error("back")
    const again = changeAssetState(back.network, asset.id, "damaged", ctx, REPORT)
    if (!again.ok) throw new Error("again")
    expect(again.network.issues.length - first.network.issues.length).toBe(0)
  })

  it("retirar un elemento es un cambio de estado: no borra bloques ni el elemento", () => {
    const net = inventory()
    const asset = net.assets[0]
    const r = changeAssetState(net, asset.id, "removed", ctx, REPORT)
    if (!r.ok) throw new Error("removed")
    expect(r.network.assets).toHaveLength(net.assets.length)
    expect(r.network.segments).toEqual(net.segments)
    expect(r.network.audit.at(-1)?.action).toBe("asset.removed")
  })

  it("varios elementos en el mismo punto se listan todos", () => {
    const net: Network = { ...ensayo(), assets: [] }
    net.assets = [
      { id: "a1", kind: "gantry", segmentId: "s0", at: 40, facing: "ab", state: "operational", signId: null },
      { id: "a2", kind: "signal", segmentId: "s0", at: 41, facing: "ab", state: "operational", signId: null },
      { id: "a3", kind: "tunnel", segmentId: "s0", at: 90, facing: "ab", state: "operational", signId: null },
    ]
    expect(assetsAtSpot(net, net.assets[0]).map((a) => a.id)).toEqual(["a1", "a2"])
    expect(assetsOnSegment(net, "s0").map((a) => a.id)).toEqual(["a1", "a2", "a3"])
    expect(blocksFromA(420, 25)).toBe(105)
  })
})

describe("rotondas: cierre de brazo", () => {
  it("cierra y reabre solo la causa propia del brazo", () => {
    const base = ensayo()
    const net: Network = { ...base, roundabouts: [{ id: "rd1", nodeId: "rotonda", arms: [{ segmentId: "s0", open: true, announcedNodeId: null }] }] }
    const closed = setArmOpen(net, "rd1", "s0", false, { ...ctx, reason: "Obra en el acceso" })
    if (!closed.ok) throw new Error("close")
    expect(closed.network.roundabouts[0].arms[0].open).toBe(false)
    expect(isClosed(closed.network, "s0", "ab")).toBe(true)
    const reopened = setArmOpen(closed.network, "rd1", "s0", true, ctx)
    if (!reopened.ok) throw new Error("reopen")
    expect(isClosed(reopened.network, "s0", "ab")).toBe(isClosed(net, "s0", "ab"))
  })

  it("cerrar exige motivo y reabrir un brazo sin cierre propio no hace nada", () => {
    const net: Network = { ...ensayo(), roundabouts: [{ id: "rd1", nodeId: "rotonda", arms: [{ segmentId: "s0", open: true, announcedNodeId: null }] }] }
    expect(setArmOpen(net, "rd1", "s0", false, { ...ctx, reason: "" })).toEqual({ ok: false, error: "invalid_input" })
    expect(setArmOpen(net, "rd1", "s0", true, ctx)).toEqual({ ok: false, error: "no_cause" })
  })
})

describe("cartel: retirada y versión", () => {
  it("retirar un cartel no toca los elementos que lo apuntaban", () => {
    const net = inventory()
    const id = net.signs[0]?.id
    if (!id) throw new Error("fixture sign")
    const r = withdrawSign(net, id, ctx)
    if (!r.ok) throw new Error("withdraw")
    expect(r.network.assets).toEqual(net.assets)
  })

  it("una versión antigua no aplica cambios", () => {
    const net = ensayo()
    expect(saveRoad(net, net.roads[0], ctx, net.version - 1)).toEqual({ ok: false, error: "stale_version" })
  })
})
