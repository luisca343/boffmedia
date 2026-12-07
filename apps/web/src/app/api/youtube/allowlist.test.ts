import { describe, expect, it } from "vitest"
import { validateYoutube, YOUTUBE_RESOURCES } from "./allowlist"

const q = (s: string) => new URLSearchParams(s)
const VID = "dQw4w9WgXcQ"
const CH = "UC" + "a".repeat(22)
const PL = "PL" + "b".repeat(32)

function ok(resource: string, query: string) {
  const v = validateYoutube(resource, q(query))
  expect(v.ok).toBe(true)
  if (!v.ok) throw new Error(v.reason)
  return v
}

function reject(resource: string | null, query: string): string {
  const v = validateYoutube(resource, q(query))
  expect(v.ok).toBe(false)
  return v.ok ? "" : v.reason
}

describe("validateYoutube: the old screens' params still pass (superset)", () => {
  it("videos: trending", () => {
    const v = ok("videos", "part=snippet,statistics,contentDetails&chart=mostPopular&maxResults=12&regionCode=ES")
    expect(v.revalidate).toBe(600)
    expect(v.cost).toBe(1)
  })
  it("videos: enrich a list of ids and a single video", () => {
    ok("videos", `part=snippet,statistics,contentDetails&id=${VID},${VID.toLowerCase()}`)
    ok("videos", `part=snippet,statistics,contentDetails&id=${VID}`)
  })
  it("search: type=video with maxResults 24 and 12", () => {
    ok("search", "part=snippet&q=pokemon%20vgc&maxResults=24&type=video")
    ok("search", "part=snippet&q=a&maxResults=12&type=video")
  })
  it("channels: snippet,statistics,brandingSettings and contentDetails", () => {
    ok("channels", `part=snippet,statistics,brandingSettings&id=${CH}`)
    ok("channels", `part=contentDetails&id=${CH}`)
  })
  it("playlistItems and commentThreads", () => {
    ok("playlistItems", `part=snippet,contentDetails&playlistId=${PL}&maxResults=24`)
    ok("commentThreads", `part=snippet&videoId=${VID}&maxResults=20&order=relevance`)
  })
})

describe("validateYoutube: new in D-07", () => {
  it("accepts the playlists resource and type=playlist in search", () => {
    const v = ok("playlists", `part=snippet,contentDetails&id=${PL},${PL}x&hl=es`)
    expect(v.resource).toBe("playlists")
    ok("search", "part=snippet&q=beats&type=video,channel,playlist&maxResults=25&pageToken=CAoQAA&relevanceLanguage=es&regionCode=ES")
  })

  it("covers every resource", () => {
    expect([...YOUTUBE_RESOURCES].sort()).toEqual(["channels", "commentThreads", "playlistItems", "playlists", "search", "videos"])
  })

  it("forces safeSearch=moderate on search and textFormat=plainText on commentThreads", () => {
    const s = ok("search", "part=snippet&q=x")
    expect(s.query).toContainEqual(["safeSearch", "moderate"])
    const c = ok("commentThreads", `part=snippet&videoId=${VID}`)
    expect(c.query).toContainEqual(["textFormat", "plainText"])
  })

  it("refuses a caller-supplied safeSearch or textFormat (they are not params)", () => {
    expect(reject("search", "part=snippet&q=x&safeSearch=none")).toBe("unknown param safeSearch")
    expect(reject("commentThreads", `part=snippet&videoId=${VID}&textFormat=html`)).toBe("unknown param textFormat")
  })

  it("search costs 100 units and revalidates at 600 s; the rest cost 1", () => {
    const s = ok("search", "part=snippet&q=x")
    expect(s.cost).toBe(100)
    expect(s.revalidate).toBe(600)
    const c = ok("channels", `part=snippet&id=${CH}`)
    expect(c.cost).toBe(1)
    expect(c.revalidate).toBe(300)
    expect(ok("videos", `part=snippet&id=${VID}`).revalidate).toBe(300)
  })
})

describe("validateYoutube: rejections", () => {
  it("rejects an unknown resource, including prototype names and null", () => {
    expect(reject("subscriptions", "part=snippet")).toBe("unknown resource")
    expect(reject("constructor", "")).toBe("unknown resource")
    expect(reject(null, "")).toBe("unknown resource")
  })

  it("rejects an unknown param, a key override and a repeated param", () => {
    expect(reject("videos", `part=snippet&id=${VID}&forMine=true`)).toBe("unknown param forMine")
    expect(reject("videos", `part=snippet&id=${VID}&key=abc`)).toBe("unknown param key")
    expect(reject("videos", `part=snippet&part=statistics&id=${VID}`)).toBe("param part must appear once")
  })

  it("rejects a part outside the resource's set", () => {
    expect(reject("videos", `part=snippet,topicDetails&id=${VID}`)).toBe("bad part")
    expect(reject("search", "part=snippet,id&q=x")).toBe("bad part")
    expect(reject("channels", `part=auditDetails&id=${CH}`)).toBe("bad part")
    expect(reject("playlists", `part=status&id=${PL}`)).toBe("bad part")
    expect(reject("commentThreads", `part=replies&videoId=${VID}`)).toBe("bad part")
  })

  it("rejects bad ids and too many ids", () => {
    expect(reject("videos", "part=snippet&id=short")).toBe("bad id")
    expect(reject("channels", `part=snippet&id=${VID}`)).toBe("bad id")
    expect(reject("playlists", "part=snippet&id=abc")).toBe("bad id")
    expect(reject("commentThreads", "part=snippet&videoId=nope")).toBe("bad videoId")
    const many = Array.from({ length: 51 }, (_, i) => `v${String(i).padStart(10, "0")}`).join(",")
    expect(reject("videos", `part=snippet&id=${many}`)).toBe("too many id values")
  })

  it("rejects maxResults out of range per resource", () => {
    expect(reject("videos", `part=snippet&id=${VID}&maxResults=51`)).toBe("bad maxResults")
    expect(reject("search", "part=snippet&q=x&maxResults=26")).toBe("bad maxResults")
    expect(reject("search", "part=snippet&q=x&maxResults=0")).toBe("bad maxResults")
    expect(reject("playlistItems", `part=snippet&playlistId=${PL}&maxResults=51`)).toBe("bad maxResults")
    expect(reject("commentThreads", `part=snippet&videoId=${VID}&maxResults=101`)).toBe("bad maxResults")
  })

  it("rejects a bad q, type, region, chart, order and token", () => {
    expect(reject("search", "part=snippet")).toBe("missing q")
    expect(reject("search", `part=snippet&q=${"a".repeat(101)}`)).toBe("bad q")
    expect(reject("search", "part=snippet&q=%20")).toBe("bad q")
    expect(reject("search", "part=snippet&q=x&type=live")).toBe("bad type")
    expect(reject("search", "part=snippet&q=x&regionCode=es")).toBe("bad regionCode")
    expect(reject("videos", "part=snippet&chart=mostLiked")).toBe("bad chart")
    expect(reject("commentThreads", `part=snippet&videoId=${VID}&order=rating`)).toBe("bad order")
    expect(reject("search", "part=snippet&q=x&pageToken=has%20space")).toBe("bad pageToken")
  })

  it("rejects a missing required param", () => {
    expect(reject("videos", "part=snippet")).toMatch(/needs one of/)
    expect(reject("videos", `id=${VID}`)).toBe("missing part")
    expect(reject("channels", "part=snippet")).toBe("missing id")
    expect(reject("playlistItems", "part=snippet")).toBe("missing playlistId")
    expect(reject("playlists", "part=snippet")).toBe("missing id")
  })
})
