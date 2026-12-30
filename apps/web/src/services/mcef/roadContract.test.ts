import { afterEach, describe, expect, it, vi } from "vitest"
import {
  roadCapabilities,
  probeRoadCapabilities,
  roadErrorCode,
  roadService,
  roadGarageGet,
  roadMarkSet,
  roadRoutePreview,
  roadRouteStart,
  roadRouteState,
  roadRouteStop,
} from "./mcefApi"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const sent = (mcefQuery: ReturnType<typeof vi.fn>) => mcefQuery.mock.calls.map(([call]) => JSON.parse(call.request))

describe("Garage and GPS contract client", () => {
  it("answers 503 everywhere outside Minecraft without calling anything", async () => {
    vi.stubGlobal("window", {})
    expect(await roadGarageGet()).toEqual({ status: 503 })
    expect(await roadMarkSet({ ref: "a", marked: true, revision: "r1" })).toEqual({ status: 503 })
    expect(await roadRoutePreview({ kind: "vehicle", ref: "a" })).toEqual({ status: 503 })
    expect(await roadRouteStart("p1")).toEqual({ status: 503 })
    expect(await roadRouteState()).toEqual({ status: 503 })
    expect(await roadRouteStop("t1")).toEqual({ status: 503 })
  })

  it("reports capabilities as unsupported outside Minecraft", async () => {
    vi.stubGlobal("window", {})
    expect(await roadCapabilities()).toBe("unsupported")
  })

  it("returns the capability object when the mod answers", async () => {
    const caps = { contract: 1, garage: true, navigation: true, marker: false }
    const mcefQuery = vi.fn(({ onSuccess }) => onSuccess(JSON.stringify(caps)))
    vi.stubGlobal("window", { mcefQuery })
    expect(await roadCapabilities()).toEqual(caps)
    expect(sent(mcefQuery)).toEqual([{ query: "ROAD_CAPABILITIES" }])
  })

  it("distinguishes a held phone from a missing garage and can query again on open", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const caps = { contract: 1, garage: true, navigation: true, marker: false, service: true }
    const mcefQuery = vi.fn()
      .mockImplementationOnce(({ onFailure }) => onFailure(409, "phone_closed"))
      .mockImplementationOnce(({ onSuccess }) => onSuccess(JSON.stringify(caps)))
    vi.stubGlobal("window", { mcefQuery })
    expect(await probeRoadCapabilities()).toBe("phone_closed")
    expect(await probeRoadCapabilities()).toEqual(caps)
    expect(sent(mcefQuery)).toEqual([{ query: "ROAD_CAPABILITIES" }, { query: "ROAD_CAPABILITIES" }])
  })

  it("recognises closed-phone service reads without swallowing missing write receipts", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const mcefQuery = vi.fn(({ onFailure }) => onFailure(409, "phone_closed"))
    vi.stubGlobal("window", { mcefQuery })
    expect(await roadService({ action: "read" })).toBe("phone_closed")
    expect(await roadService({ action: "confirm", ref: "v", ticket: "t" })).toBeNull()
    expect(mcefQuery).toHaveBeenCalledTimes(2)
  })

  it("treats an old jar's 'Unknown query type' as unsupported", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const mcefQuery = vi.fn(({ onFailure }) => onFailure(400, "Unknown query type"))
    vi.stubGlobal("window", { mcefQuery })
    expect(await roadCapabilities()).toBe("unsupported")
  })

  it("treats silence for three seconds as unsupported", async () => {
    vi.useFakeTimers()
    const mcefQuery = vi.fn(() => {})
    vi.stubGlobal("window", { mcefQuery })
    const pending = roadCapabilities()
    await vi.advanceTimersByTimeAsync(3000)
    expect(await pending).toBe("unsupported")
  })

  it("sends the garage read and the mark with the revision, never a UUID", async () => {
    const garage = { revision: "r1", synced: true, truncated: false, vehicles: [] }
    const mcefQuery = vi.fn(({ onSuccess }) => onSuccess(JSON.stringify(garage)))
    vi.stubGlobal("window", { mcefQuery })
    expect(await roadGarageGet()).toEqual({ status: 200, data: garage })
    expect(await roadMarkSet({ ref: "a1", marked: true, revision: "r1" })).toEqual({ status: 200, data: garage })
    expect(sent(mcefQuery)).toEqual([
      { query: "ROAD_GARAGE_GET" },
      { query: "ROAD_MARK_SET", ref: "a1", marked: true, revision: "r1" },
    ])
  })

  it("sends the destination union and the preview id unchanged", async () => {
    const mcefQuery = vi.fn(({ onSuccess }) => onSuccess(JSON.stringify({ id: "p1" })))
    vi.stubGlobal("window", { mcefQuery })
    await roadRoutePreview({ kind: "node", version: "v1", index: 4 })
    await roadRouteStart("p1")
    await roadRouteStop("t1")
    await roadRouteState()
    expect(sent(mcefQuery)).toEqual([
      { query: "ROAD_ROUTE_PREVIEW", destination: { kind: "node", version: "v1", index: 4 } },
      { query: "ROAD_ROUTE_START", id: "p1" },
      { query: "ROAD_ROUTE_STOP", trip: "t1" },
      { query: "ROAD_ROUTE_STATE" },
    ])
  })

  it("keeps the mod's stable code in error and maps it without reading the text", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const mcefQuery = vi.fn(({ onFailure }) => onFailure(409, "stale_preview"))
    vi.stubGlobal("window", { mcefQuery })
    const result = await roadRouteStart("old")
    expect(result.error).toBe("stale_preview")
    expect(roadErrorCode(result)).toBe("stale_preview")
  })

  it("maps unknown errors and missing bridges to fixed codes", () => {
    expect(roadErrorCode({ status: 503 })).toBe("no_client")
    expect(roadErrorCode({ status: 400, error: "Algo raro" })).toBe("unknown")
    expect(roadErrorCode({ status: 400, error: "off_road" })).toBe("off_road")
  })
})
