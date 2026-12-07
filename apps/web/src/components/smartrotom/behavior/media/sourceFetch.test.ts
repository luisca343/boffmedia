import { afterEach, describe, expect, it, vi } from "vitest"
import { endpointOfUrl, fetchSource, isMediaSourceError, MediaSourceError, sourceOfUrl } from "./sourceFetch"

function reply(status: number, body: unknown): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

async function failure(url: string): Promise<MediaSourceError> {
  try {
    await fetchSource(url)
  } catch (e) {
    if (isMediaSourceError(e)) return e
    throw e
  }
  throw new Error("expected fetchSource to throw")
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("fetchSource", () => {
  it("returns the parsed JSON on 2xx", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(200, { data: [1, 2] })))
    await expect(fetchSource<{ data: number[] }>("/api/twitch/helix?endpoint=streams")).resolves.toEqual({
      data: [1, 2],
    })
  })

  it.each([
    ["bad_request", 400, "twitch", "streams"],
    ["not_configured", 503, "twitch", "streams"],
    ["upstream_unavailable", 503, "twitch", "users"],
    ["rate_limited", 429, "twitch", "clips"],
    ["upstream_error", 502, "twitch", "videos"],
    ["quota_exceeded", 503, "youtube", "search"],
    ["comments_disabled", 403, "youtube", "commentThreads"],
    ["not_found", 404, "youtube", "playlists"],
  ] as const)("reads code %s from the error body", async (code, status, source, endpoint) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(status, { error: { source, code, status, endpoint } })))
    const err = await failure("/api/anything?x=1")
    expect(err).toBeInstanceOf(MediaSourceError)
    expect(err.source).toBe(source)
    expect(err.code).toBe(code)
    expect(err.status).toBe(status)
    expect(err.endpoint).toBe(endpoint)
  })

  it("falls back to the status when the body is not the shared shape", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(503, "<html>down</html>")))
    const err = await failure("/api/youtube?resource=videos")
    expect(err.code).toBe("upstream_unavailable")
    expect(err.source).toBe("youtube")
    expect(err.endpoint).toBe("videos")
  })

  it("ignores an unknown code in the body and uses the status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(429, { error: { source: "twitch", code: "weird" } })))
    const err = await failure("/api/twitch/helix?endpoint=games")
    expect(err.code).toBe("rate_limited")
    expect(err.source).toBe("twitch")
  })

  it("maps a rejected fetch to network while the browser is online", async () => {
    vi.stubGlobal("navigator", { onLine: true })
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")))
    const err = await failure("/api/twitch/helix?endpoint=streams")
    expect(err.code).toBe("network")
    expect(err.status).toBe(0)
    expect(err.source).toBe("twitch")
  })

  it("maps a rejected fetch to offline when navigator.onLine is false", async () => {
    vi.stubGlobal("navigator", { onLine: false })
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")))
    const err = await failure("/api/youtube?resource=search&q=a")
    expect(err.code).toBe("offline")
    expect(err.status).toBe(0)
  })

  it("lets an abort through untouched", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("aborted", "AbortError")))
    await expect(fetchSource("/api/youtube?resource=search")).rejects.toMatchObject({ name: "AbortError" })
  })

  it("reports a 2xx with a broken body as upstream_error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(reply(200, "not json")))
    const err = await failure("/api/youtube?resource=videos")
    expect(err.code).toBe("upstream_error")
    expect(err.status).toBe(200)
  })
})

describe("url helpers", () => {
  it("tells the source and endpoint from the url", () => {
    expect(sourceOfUrl("/api/twitch/helix?endpoint=streams")).toBe("twitch")
    expect(sourceOfUrl("/api/youtube?resource=videos")).toBe("youtube")
    expect(endpointOfUrl("/api/twitch/helix?endpoint=games%2Ftop&first=5")).toBe("games/top")
    expect(endpointOfUrl("/api/youtube?resource=search&q=x")).toBe("search")
    expect(endpointOfUrl("/api/youtube")).toBe("")
  })
})
