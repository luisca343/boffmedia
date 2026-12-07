import { describe, expect, it } from "vitest"
import { cacheKey, HELIX_ENDPOINTS, validate } from "./allowlist"

const q = (s: string) => new URLSearchParams(s)
const ids = (n: number) => Array.from({ length: n }, (_, i) => String(1000 + i))

describe("validate: accepted endpoints", () => {
  it.each([
    ["streams", "user_login=ficus&first=5&language=es", 30],
    ["users", "login=ficus", 600],
    ["games", "id=33214", 600],
    ["games/top", "first=20", 120],
    ["search/channels", "query=boff&first=10&live_only=true", 60],
    ["search/categories", "query=pokemon&first=5", 60],
    ["channels", "broadcaster_id=123", 600],
    ["channels/followers", "broadcaster_id=123", 600],
    ["videos", "user_id=123&type=archive&first=10", 300],
    ["clips", "broadcaster_id=123&first=20", 300],
    ["schedule", "broadcaster_id=123&first=5", 900],
  ] as const)("accepts %s with its ttl", (endpoint, query, ttl) => {
    const v = validate(endpoint, q(query))
    expect(v.ok).toBe(true)
    if (v.ok) {
      expect(v.endpoint).toBe(endpoint)
      expect(v.ttl).toBe(ttl)
    }
  })

  it("covers every endpoint of D-06", () => {
    expect([...HELIX_ENDPOINTS].sort()).toEqual(
      ["channels", "channels/followers", "clips", "games", "games/top", "schedule", "search/categories", "search/channels", "streams", "users", "videos"].sort(),
    )
  })

  it("accepts a bare games/top and streams (no required param)", () => {
    expect(validate("games/top", q("")).ok).toBe(true)
    expect(validate("streams", q("")).ok).toBe(true)
  })

  it("accepts 100 ids, as a list or repeated, and normalizes both the same", () => {
    const repeated = new URLSearchParams()
    for (const id of ids(100)) repeated.append("id", id)
    const a = validate("users", repeated)
    const b = validate("users", q(`id=${ids(100).join(",")}`))
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) expect(cacheKey(a)).toBe(cacheKey(b))
  })

  it("sorts pairs so the cache key does not depend on param order", () => {
    const a = validate("streams", q("first=5&user_login=b&user_login=a"))
    const b = validate("streams", q("user_login=a&user_login=b&first=5"))
    expect(a.ok && b.ok).toBe(true)
    if (a.ok && b.ok) expect(cacheKey(a)).toBe(cacheKey(b))
  })

  it("accepts a base64url cursor and an RFC 3339 clip window", () => {
    expect(validate("streams", q("after=eyJiIjpudWxsLCJhIjp7Ik9mZnNldCI6MjB9fQ")).ok).toBe(true)
    expect(validate("clips", q("game_id=1&started_at=2026-12-01T00:00:00Z&ended_at=2026-12-07T10:00:00.000%2B01:00")).ok).toBe(true)
  })
})

describe("validate: followers", () => {
  it("forces first to 1 and reduces the body to the total", () => {
    const v = validate("channels/followers", q("broadcaster_id=123&first=50"))
    expect(v.ok).toBe(true)
    if (v.ok) {
      expect(v.query).toEqual([["broadcaster_id", "123"], ["first", "1"]])
      expect(v.reduce).toBe("total")
    }
  })

  it("rejects first above 100", () => {
    const v = validate("channels/followers", q("broadcaster_id=123&first=101"))
    expect(v).toEqual({ ok: false, reason: "bad first" })
  })

  it("rejects any other param and a missing broadcaster_id", () => {
    expect(validate("channels/followers", q("broadcaster_id=123&user_id=5")).ok).toBe(false)
    expect(validate("channels/followers", q("")).ok).toBe(false)
  })
})

describe("validate: rejections carry a reason", () => {
  const reject = (endpoint: string | null, query: string) => {
    const v = validate(endpoint, q(query))
    expect(v.ok).toBe(false)
    return v.ok ? "" : v.reason
  }

  it("rejects an unknown or missing endpoint, including prototype names", () => {
    expect(reject("moderation/bans", "")).toBe("unknown endpoint")
    expect(reject(null, "")).toBe("unknown endpoint")
    expect(reject("constructor", "")).toBe("unknown endpoint")
    expect(reject("../users", "login=a")).toBe("unknown endpoint")
  })

  it("rejects an unknown param", () => {
    expect(reject("streams", "user_login=a&secret=1")).toBe("unknown param secret")
    expect(reject("games/top", "constructor=1")).toBe("unknown param constructor")
    expect(reject("users", "login=a&client_id=x")).toBe("unknown param client_id")
  })

  it("rejects a bad login, id and cursor", () => {
    expect(reject("users", "login=bad name")).toBe("bad login")
    expect(reject("users", "login=waytoolongloginwaytoolongloginx")).toBe("bad login")
    expect(reject("users", "id=12a")).toBe("bad id")
    expect(reject("users", "id=1234567890123")).toBe("bad id")
    expect(reject("streams", "after=has space")).toBe("bad after")
    expect(reject("streams", `after=${"a".repeat(513)}`)).toBe("bad after")
  })

  it("rejects more than 100 ids or logins", () => {
    expect(reject("users", `id=${ids(101).join(",")}`)).toBe("too many id values")
    expect(reject("streams", `user_login=${Array.from({ length: 101 }, (_, i) => `u${i}`).join(",")}`)).toBe("too many user_login values")
  })

  it("rejects first out of range", () => {
    expect(reject("streams", "first=0")).toBe("bad first")
    expect(reject("streams", "first=101")).toBe("bad first")
    expect(reject("search/channels", "query=a&first=21")).toBe("bad first")
    expect(reject("search/categories", "query=a&first=21")).toBe("bad first")
    expect(reject("games/top", "first=-1")).toBe("bad first")
  })

  it("rejects a bad search query and a missing one", () => {
    expect(reject("search/channels", "")).toBe("missing query")
    expect(reject("search/channels", "query=%20%20")).toBe("bad query")
    expect(reject("search/channels", `query=${"a".repeat(101)}`)).toBe("bad query")
    expect(reject("search/channels", "query=a&live_only=maybe")).toBe("bad live_only")
  })

  it("rejects a repeated scalar param", () => {
    expect(reject("streams", "first=1&first=2")).toBe("param first must appear once")
  })

  it("rejects the wrong id combination for videos and clips", () => {
    expect(reject("videos", "")).toMatch(/exactly one of/)
    expect(reject("videos", "id=1&user_id=2")).toMatch(/exactly one of/)
    expect(reject("clips", "id=1&game_id=2")).toMatch(/exactly one of/)
    expect(reject("videos", "user_id=1&type=live")).toBe("bad type")
  })

  it("takes clip slugs as clip ids and refuses anything else", () => {
    expect(validate("clips", q("id=VibrantNimbleWaterYee-aH3xBYrZGykbjCwi")).ok).toBe(true)
    expect(validate("clips", q("id=AwkwardHelplessSalamanderSwiftRage")).ok).toBe(true)
    expect(reject("clips", "id=bad%20slug")).toMatch(/id/)
    expect(reject("clips", "id=a%2Fb")).toMatch(/id/)
  })

  it("rejects bad clip dates", () => {
    expect(reject("clips", "game_id=1&started_at=yesterday")).toBe("bad started_at")
    expect(reject("clips", "game_id=1&started_at=2026-13-45T00:00:00Z")).toBe("bad started_at")
    expect(reject("clips", "game_id=1&ended_at=2026-12-07T00:00:00Z")).toBe("ended_at needs started_at")
  })

  it("rejects users without id or login, games without id, channels without broadcaster_id", () => {
    expect(reject("users", "")).toMatch(/needs one of/)
    expect(reject("games", "")).toBe("missing id")
    expect(reject("channels", "")).toBe("missing broadcaster_id")
  })
})

describe("validate: schedule (D-45)", () => {
  it("accepts one broadcaster_id with first 1-10 and a 900 s ttl", () => {
    for (const first of ["1", "10"]) {
      const v = validate("schedule", q(`broadcaster_id=123&first=${first}`))
      expect(v.ok).toBe(true)
      if (v.ok) expect(v.ttl).toBe(900)
    }
    expect(validate("schedule", q("broadcaster_id=123")).ok).toBe(true)
  })

  it("refuses a missing, repeated or listed broadcaster_id", () => {
    expect(validate("schedule", q("first=5")).ok).toBe(false)
    expect(validate("schedule", q("broadcaster_id=1&broadcaster_id=2")).ok).toBe(false)
    expect(validate("schedule", q("broadcaster_id=1,2")).ok).toBe(false)
    expect(validate("schedule", q("broadcaster_id=abc")).ok).toBe(false)
  })

  it("refuses first outside 1-10 and unknown params", () => {
    expect(validate("schedule", q("broadcaster_id=1&first=0")).ok).toBe(false)
    expect(validate("schedule", q("broadcaster_id=1&first=11")).ok).toBe(false)
    expect(validate("schedule", q("broadcaster_id=1&after=abc")).ok).toBe(false)
    expect(validate("schedule", q("broadcaster_id=1&start_time=2026-01-01T00:00:00Z")).ok).toBe(false)
  })
})
