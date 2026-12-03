import { beforeEach, describe, expect, it, vi } from "vitest"
import { canViewerAccessTool } from "@boffmedia/tool-access"

const runtime = vi.hoisted(() => ({
  isDesktop: vi.fn(() => true),
  toolApiBaseUrl: vi.fn(() => "http://api.test"),
  toolApiRequest: vi.fn(),
  toolDbGet: vi.fn(),
  toolDbPut: vi.fn(),
}))
vi.mock("../../runtime", () => runtime)

import {
  getToolAccessSnapshot,
  loadToolAccess,
  refreshToolAccess,
  resetToolAccessForTests,
  TOOL_ACCESS_REFRESH_MS,
} from "../toolAccess"

const entry = (toolId: string, state: string) => ({
  toolId,
  parentId: null,
  state,
  defaultState: "enabled",
  overridden: true,
  effectiveState: state,
})

beforeEach(() => {
  resetToolAccessForTests()
  vi.clearAllMocks()
  runtime.isDesktop.mockReturnValue(true)
  runtime.toolDbGet.mockResolvedValue(null)
  runtime.toolDbPut.mockResolvedValue(undefined)
})

describe("toolAccess service", () => {
  it("network success caches and publishes", async () => {
    runtime.toolApiRequest.mockResolvedValue({
      success: true,
      data: [entry("pokemon.pmdsky", "disabled")],
    })
    const seen: unknown[] = []
    const { subscribeToolAccess } = await import("../toolAccess")
    subscribeToolAccess(() => seen.push(getToolAccessSnapshot()))

    await loadToolAccess()

    expect(getToolAccessSnapshot()).toEqual({ "pokemon.pmdsky": "disabled" })
    expect(seen).toHaveLength(1)
    expect(runtime.toolDbPut).toHaveBeenCalledWith(
      "launcher",
      "tool-access",
      "current",
      JSON.stringify({ "pokemon.pmdsky": "disabled" }),
    )
  })

  it("network failure with cache publishes the cached map", async () => {
    runtime.toolApiRequest.mockRejectedValue(new Error("offline"))
    runtime.toolDbGet.mockResolvedValue(JSON.stringify({ "pokemon.pmdsky": "staff" }))

    await loadToolAccess()

    expect(getToolAccessSnapshot()).toEqual({ "pokemon.pmdsky": "staff" })
    expect(runtime.toolDbPut).not.toHaveBeenCalled()
  })

  it("failure without cache leaves the snapshot null, so defaults apply", async () => {
    runtime.toolApiRequest.mockResolvedValue({ success: false, message: "boom" })

    await loadToolAccess()

    expect(getToolAccessSnapshot()).toBeNull()
    expect(canViewerAccessTool("pokemon.pmdsky", { access: getToolAccessSnapshot() })).toBe(true)
  })

  it("a refresh that disables the open tool makes it inaccessible", async () => {
    runtime.toolApiRequest.mockResolvedValueOnce({ success: true, data: [] })
    await loadToolAccess()
    expect(canViewerAccessTool("pokemon.pmdsky", { access: getToolAccessSnapshot() })).toBe(true)

    runtime.toolApiRequest.mockResolvedValueOnce({
      success: true,
      data: [entry("pokemon.pmdsky", "disabled")],
    })
    await loadToolAccess()
    expect(canViewerAccessTool("pokemon.pmdsky", { access: getToolAccessSnapshot() })).toBe(false)
  })

  it("a failed refresh keeps the map already known", async () => {
    runtime.toolApiRequest.mockResolvedValueOnce({
      success: true,
      data: [entry("pokemon.pmdsky", "disabled")],
    })
    await loadToolAccess()
    runtime.toolApiRequest.mockRejectedValueOnce(new Error("offline"))
    await loadToolAccess()
    expect(getToolAccessSnapshot()).toEqual({ "pokemon.pmdsky": "disabled" })
  })

  it("focus refresh is throttled", async () => {
    runtime.toolApiRequest.mockResolvedValue({ success: true, data: [] })
    await loadToolAccess()
    const t0 = Date.now()

    await refreshToolAccess(t0 + 1_000)
    expect(runtime.toolApiRequest).toHaveBeenCalledTimes(1)

    await refreshToolAccess(t0 + TOOL_ACCESS_REFRESH_MS + 1_000)
    expect(runtime.toolApiRequest).toHaveBeenCalledTimes(2)
  })
})
