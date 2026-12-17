import { afterEach, describe, expect, it, vi } from "vitest"
import { openGarage, roadNetwork, roadRestrictionErrorCode, type RoadEdit, type RoadRestrictionEdit } from "./mcefApi"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("SmartRotom garage", () => {
  it("only sends the native action, without player or vehicle ids", async () => {
    const mcefQuery = vi.fn(({ onSuccess }) => onSuccess(JSON.stringify({ status: "ok" })))
    vi.stubGlobal("window", { mcefQuery })
    expect(await openGarage()).toEqual({ status: 200, data: { status: "ok" } })
    expect(JSON.parse(mcefQuery.mock.calls[0][0].request)).toEqual({ query: "OPEN_GARAGE" })
  })

  it("handles absent clients", async () => {
    vi.stubGlobal("window", {})
    expect(await openGarage()).toEqual({ status: 503 })
  })
})

describe("SmartRotom road network bridge", () => {
  it("reports unavailable outside Minecraft", async () => {
    vi.stubGlobal("window", {})
    expect(await roadNetwork()).toEqual({ status: 503 })
  })

  it("requests the current world without an edit", async () => {
    const view = { version: "v1", nodes: [], links: [] }
    const mcefQuery = vi.fn(({ onSuccess }) => onSuccess(JSON.stringify(view)))
    vi.stubGlobal("window", { mcefQuery })
    expect(await roadNetwork()).toEqual({ status: 200, data: view })
    expect(JSON.parse(mcefQuery.mock.calls[0][0].request)).toEqual({ query: "ROAD_MAP_GET" })
  })

  it("preserves the version, visibility and link state and never retries a stale edit", async () => {
    const edits: RoadEdit[] = [
      { action: "node", index: 1, version: "v1", enabled: false, code: "W-34", road: "Islas", label: "Puerto Sur" },
      { action: "link", index: 2, version: "v1", enabled: false },
      { action: "link", index: 2, version: "v1", enabled: true },
    ]
    vi.spyOn(console, "error").mockImplementation(() => {})
    const mcefQuery = vi.fn(({ onFailure }) => onFailure(409, "Conflicto"))
    vi.stubGlobal("window", { mcefQuery })
    for (const edit of edits) {
      expect(await roadNetwork(edit)).toMatchObject({ error: "Conflicto" })
    }
    expect(mcefQuery.mock.calls.map(([call]) => JSON.parse(call.request))).toEqual(
      edits.map(edit => ({ query: "ROAD_MAP_APPLY", edit })),
    )
  })

  it("wraps a revision-checked restriction op inside edit, the way the mod forwards it", async () => {
    const op: RoadRestrictionEdit = { action: "restriction.add", expectedRevision: 4, key: "0,0/s>40,0/w", cause: { kind: "manual", direction: "AB", reason: "Firme 12" } }
    const mcefQuery = vi.fn(({ onSuccess }) => onSuccess(JSON.stringify({ version: "v5", nodes: [], links: [], revision: 5 })))
    vi.stubGlobal("window", { mcefQuery })
    expect(await roadNetwork(op)).toMatchObject({ status: 200, data: { revision: 5 } })
    expect(JSON.parse(mcefQuery.mock.calls[0][0].request)).toEqual({ query: "ROAD_MAP_APPLY", edit: op })
  })

  it("reads the Roads code of a restriction failure and answers unknown for anything else", () => {
    expect(roadRestrictionErrorCode("[stale_revision] La red cambió. Vuelve a editar.")).toBe("stale_revision")
    expect(roadRestrictionErrorCode("Se requiere permiso de operador")).toBe("unknown")
  })
})
