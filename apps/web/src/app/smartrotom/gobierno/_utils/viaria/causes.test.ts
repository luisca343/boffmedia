import { describe, expect, it } from "vitest"
import type { ActionContext } from "../../_types/viaria"
import { addCause, blockingCauses, isClosed, isPassable, removeCause, withoutCause } from "./causes"
import { segmentStatus } from "./status"
import { ensayo } from "./__fixtures__/ensayo"

const ctx: ActionContext = { actor: "Luis", at: "2026-12-18T09:00:00Z", reason: "Control" }

describe("causas de cierre independientes", () => {
  it("un tramo queda cerrado mientras quede alguna causa", () => {
    let net = ensayo()
    const added = addCause(net, { segmentId: "s6", kind: "manual", direction: "both", reason: "Segundo motivo", sourceId: null }, ctx)
    if (!added.ok) throw new Error("setup")
    net = added.network
    expect(blockingCauses(net, "s6")).toHaveLength(2)

    const first = removeCause(net, "mc-1", ctx)
    if (!first.ok) throw new Error("setup")
    expect(isClosed(first.network, "s6", "ab")).toBe(true)
    expect(segmentStatus(first.network, "s6")).toBe("closed")

    const last = removeCause(first.network, net.causes[net.causes.length - 1].id, ctx)
    if (!last.ok) throw new Error("setup")
    expect(isClosed(last.network, "s6", "ab")).toBe(false)
    expect(segmentStatus(last.network, "s6")).toBe("open")
  })

  it("un corte físico no se levanta con un cierre ni al revés", () => {
    const net = ensayo()
    expect(isPassable(net, "s7", "ab")).toBe(false)
    expect(segmentStatus(net, "s7")).toBe("cut")
    // Removing the manual closure elsewhere never touches the cut on s7.
    const reopened = removeCause(net, "mc-1", ctx)
    if (!reopened.ok) throw new Error("setup")
    expect(segmentStatus(reopened.network, "s7")).toBe("cut")
  })

  it("quitar una causa no toca las ajenas", () => {
    const net = ensayo()
    const result = removeCause(net, "mc-1", ctx)
    if (!result.ok) throw new Error("setup")
    expect(result.network.causes.map((c) => c.id)).toEqual(["cc-1"])
    expect(result.network.audit.at(-1)).toMatchObject({ version: 18, action: "cause.remove.manual", targetId: "mc-1" })
  })

  it("rechaza una versión anterior y una causa inexistente", () => {
    const net = ensayo()
    expect(removeCause(net, "mc-1", ctx, 16)).toEqual({ ok: false, error: "stale_version" })
    expect(removeCause(net, "mc-404", ctx)).toEqual({ ok: false, error: "no_cause" })
  })

  it("exige motivo y segmento existente al añadir", () => {
    const net = ensayo()
    expect(addCause(net, { segmentId: "s0", kind: "manual", direction: "both", reason: "   ", sourceId: null }, ctx)).toEqual({ ok: false, error: "invalid_input" })
    expect(addCause(net, { segmentId: "nope", kind: "manual", direction: "both", reason: "x", sourceId: null }, ctx)).toEqual({ ok: false, error: "not_found" })
  })

  it("una causa con sentido solo cierra ese sentido", () => {
    let net = ensayo()
    const r = addCause(net, { segmentId: "s0", kind: "manual", direction: "ab", reason: "Obras en sentido A→B", sourceId: null }, ctx)
    if (!r.ok) throw new Error("setup")
    net = r.network
    expect(isClosed(net, "s0", "ab")).toBe(true)
    expect(isClosed(net, "s0", "ba")).toBe(false)
  })

  it("la simulación de reapertura no registra nada", () => {
    const net = ensayo()
    const preview = withoutCause(net, "mc-1")
    expect(preview.causes.map((c) => c.id)).toEqual(["cc-1"])
    expect(preview.version).toBe(net.version)
    expect(preview.audit).toEqual(net.audit)
    expect(net.causes.map((c) => c.id)).toContain("mc-1")
  })
})
