import { afterEach, describe, expect, it, vi } from "vitest"
import { roadNetwork, type RoadEdit } from "./mcefApi"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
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
})
