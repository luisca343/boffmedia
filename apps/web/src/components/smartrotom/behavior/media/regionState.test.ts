import { describe, expect, it, vi } from "vitest"
import { mediaQueryOptions, shouldRetry, toRegionState, type QueryLike } from "./regionState"
import { MediaSourceError } from "./sourceFetch"
import { ApiError } from "@/services/http/core"

function query(over: Partial<QueryLike>): QueryLike {
  return { status: "pending", data: undefined, error: null, refetch: vi.fn(), ...over }
}

describe("toRegionState", () => {
  it("is loading while the first request is pending", () => {
    expect(toRegionState(query({}), true, true)).toEqual({ kind: "loading" })
  })

  it("is ready when data has items", () => {
    expect(toRegionState(query({ status: "success", data: [1] }), false, true)).toEqual({ kind: "ready" })
  })

  it("is empty only on a success with no items", () => {
    expect(toRegionState(query({ status: "success", data: [] }), true, true)).toEqual({ kind: "empty" })
  })

  it("is an error with the cause when a request failed and there is no data", () => {
    const refetch = vi.fn()
    const state = toRegionState(
      query({ status: "error", error: new MediaSourceError("twitch", "upstream_unavailable", 503, "streams"), refetch }),
      true,
      true,
    )
    expect(state).toMatchObject({
      kind: "error",
      source: "twitch",
      code: "upstream_unavailable",
      status: 503,
      endpoint: "streams",
    })
    if (state.kind === "error") state.retry()
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it("describes a plain Error as unknown", () => {
    const state = toRegionState(query({ status: "error", error: new Error("boom") }), true, true)
    expect(state).toMatchObject({ kind: "error", source: "unknown", code: "unknown", status: 0, endpoint: "" })
  })

  it("is offline when there is no data and the browser is offline, even pending", () => {
    expect(toRegionState(query({}), true, false)).toMatchObject({ kind: "offline" })
  })

  it("is offline when the request failed with no data and the browser is offline", () => {
    const err = new MediaSourceError("youtube", "offline", 0, "search")
    expect(toRegionState(query({ status: "error", error: err }), true, false)).toMatchObject({ kind: "offline" })
  })

  it("keeps data on screen when a background refetch fails", () => {
    const failed = query({ status: "error", data: [1, 2], error: new MediaSourceError("youtube", "network", 0, "videos") })
    expect(toRegionState(failed, false, true)).toEqual({ kind: "ready" })
  })

  it("keeps data on screen when the browser goes offline", () => {
    expect(toRegionState(query({ status: "success", data: [1] }), false, false)).toEqual({ kind: "ready" })
  })

  it("keeps an empty answer empty when a refetch fails", () => {
    const failed = query({ status: "error", data: [], error: new Error("x") })
    expect(toRegionState(failed, true, true)).toEqual({ kind: "empty" })
  })
})

describe("shouldRetry and mediaQueryOptions", () => {
  it("retries once on 5xx and network failures", () => {
    expect(shouldRetry(0, new MediaSourceError("twitch", "upstream_error", 502, "streams"))).toBe(true)
    expect(shouldRetry(0, new MediaSourceError("twitch", "network", 0, "streams"))).toBe(true)
    expect(shouldRetry(1, new MediaSourceError("twitch", "upstream_error", 502, "streams"))).toBe(false)
  })

  it("never retries a 4xx", () => {
    expect(shouldRetry(0, new MediaSourceError("youtube", "bad_request", 400, "search"))).toBe(false)
    expect(shouldRetry(0, new MediaSourceError("youtube", "comments_disabled", 403, "commentThreads"))).toBe(false)
    expect(shouldRetry(0, new MediaSourceError("twitch", "rate_limited", 429, "clips"))).toBe(false)
  })

  it("exports the shared query options", () => {
    expect(mediaQueryOptions).toMatchObject({
      networkMode: "online",
      refetchOnReconnect: true,
      staleTime: 300_000,
      gcTime: 1_800_000,
    })
    expect(mediaQueryOptions.retry).toBe(shouldRetry)
  })
})

describe("server errors (ApiError from the rotom client)", () => {
  const unavailable = new ApiError({ statusCode: 503, success: false, message: "x", code: "MEDIA_YOUTUBE_UNAVAILABLE" } as never)
  const notLinked = new ApiError({ statusCode: 409, success: false, message: "x", code: "MEDIA_TWITCH_NOT_LINKED" } as never)

  it("is an error from the server carrying its machine code, never empty", () => {
    const state = toRegionState(query({ status: "error", error: unavailable }), true, true)
    expect(state).toMatchObject({ kind: "error", source: "server", status: 503, serverCode: "MEDIA_YOUTUBE_UNAVAILABLE" })
  })

  it("retries a server 5xx once and never a server 4xx", () => {
    expect(shouldRetry(0, unavailable)).toBe(true)
    expect(shouldRetry(1, unavailable)).toBe(false)
    expect(shouldRetry(0, notLinked)).toBe(false)
  })
})
