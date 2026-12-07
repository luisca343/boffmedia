import { describe, expect, it, vi } from "vitest"
import { parseDeviceEntries, type DeviceEntry } from "./deviceHistory"
import {
  chunk,
  clampWatchedAt,
  keyRemovalDecision,
  mergeNewest,
  runHistoryImport,
  type ImportDeps,
} from "./historyImport"

const NOW = Date.parse("2026-12-07T12:00:00Z")
const yt = (id: string, watchedAt: number): DeviceEntry => ({ provider: "youtube", itemKind: "video", itemId: id, watchedAt })

function deps(over: Partial<ImportDeps> & { entries?: Partial<Record<"youtube" | "twitch", DeviceEntry[]>> } = {}) {
  let flagged = false
  const { entries, ...rest } = over
  const base: ImportDeps = {
    read: (p) => entries?.[p] ?? [],
    post: vi.fn(async (items) => ({ imported: items.length, skipped: 0, paused: false })),
    removeKey: vi.fn(),
    flag: { isSet: () => flagged, set: () => void (flagged = true) },
    now: () => NOW,
    ...rest,
  }
  return base
}

describe("mergeNewest", () => {
  it("keeps the newest visit of an item and sorts newest first", () => {
    const merged = mergeNewest([yt("aaaaaaaaaaa", 10), yt("bbbbbbbbbbb", 30), yt("aaaaaaaaaaa", 20)])
    expect(merged.map((e) => [e.itemId, e.watchedAt])).toEqual([
      ["bbbbbbbbbbb", 30],
      ["aaaaaaaaaaa", 20],
    ])
  })
})

describe("clampWatchedAt", () => {
  it("never sends the future or a missing time", () => {
    expect(clampWatchedAt(NOW + 9_000_000, NOW)).toBe(new Date(NOW).toISOString())
    expect(clampWatchedAt(0, NOW)).toBe(new Date(NOW).toISOString())
    expect(clampWatchedAt(NOW - 1000, NOW)).toBe(new Date(NOW - 1000).toISOString())
  })
})

describe("chunk", () => {
  it("caps each request at 100", () => {
    const parts = chunk(Array.from({ length: 250 }, (_, i) => i))
    expect(parts.map((p) => p.length)).toEqual([100, 100, 50])
  })
})

describe("keyRemovalDecision", () => {
  it("removes only on an answer with paused false", () => {
    expect(keyRemovalDecision({ paused: false })).toBe("remove")
    expect(keyRemovalDecision({ paused: true })).toBe("keep")
    expect(keyRemovalDecision(null)).toBe("keep")
  })
})

describe("parseDeviceEntries", () => {
  it("reads the first-phase shapes and maps Twitch to the API ids", () => {
    expect(parseDeviceEntries("youtube", [{ id: "dQw4w9WgXcQ", timestamp: 5 }, { id: "short" }, null])).toEqual([
      yt("dQw4w9WgXcQ", 5),
    ])
    expect(
      parseDeviceEntries("twitch", [
        { id: "999", kind: "live", login: "Ficus_Lab", timestamp: 7 },
        { id: "SomeClip-Slug", type: "clip", timestamp: 8 },
        { id: "12345", kind: "vod", timestamp: 9 },
        { id: "x", kind: "bogus" },
      ]),
    ).toEqual([
      { provider: "twitch", itemKind: "stream", itemId: "ficus_lab", watchedAt: 7 },
      { provider: "twitch", itemKind: "clip", itemId: "SomeClip-Slug", watchedAt: 8 },
      { provider: "twitch", itemKind: "video", itemId: "12345", watchedAt: 9 },
    ])
  })
})

describe("runHistoryImport", () => {
  it("imports once per session, removes the key after paused false", async () => {
    const d = deps({ entries: { youtube: [yt("aaaaaaaaaaa", 1)] } })
    expect(await runHistoryImport(d)).toEqual({ status: "done", imported: 1 })
    expect(d.post).toHaveBeenCalledTimes(1)
    expect(d.removeKey).toHaveBeenCalledWith("youtube")
    expect(await runHistoryImport(d)).toEqual({ status: "skipped" })
    expect(d.post).toHaveBeenCalledTimes(1)
  })

  it("sends at most 100 per request", async () => {
    const many = Array.from({ length: 120 }, (_, i) => yt(String(i).padStart(11, "a"), i + 1))
    const d = deps({ entries: { youtube: many } })
    await runHistoryImport(d)
    const sizes = vi.mocked(d.post).mock.calls.map(([items]) => items.length)
    expect(sizes).toEqual([100, 20])
  })

  it("keeps the key while history is paused and stops", async () => {
    const d = deps({
      entries: { youtube: [yt("aaaaaaaaaaa", 1)], twitch: [{ provider: "twitch", itemKind: "clip", itemId: "slug", watchedAt: 2 }] },
      post: vi.fn(async () => ({ imported: 0, skipped: 0, paused: true })),
    })
    expect(await runHistoryImport(d)).toEqual({ status: "kept", imported: 0, reason: "paused" })
    expect(d.removeKey).not.toHaveBeenCalled()
    expect(d.post).toHaveBeenCalledTimes(1)
  })

  it("keeps the key after an error", async () => {
    const d = deps({
      entries: { youtube: [yt("aaaaaaaaaaa", 1)] },
      post: vi.fn(async () => {
        throw new Error("503")
      }),
    })
    expect(await runHistoryImport(d)).toEqual({ status: "kept", imported: 0, reason: "error" })
    expect(d.removeKey).not.toHaveBeenCalled()
  })

  it("does nothing when there is no device history", async () => {
    const d = deps()
    expect(await runHistoryImport(d)).toEqual({ status: "nothing" })
    expect(d.post).not.toHaveBeenCalled()
  })
})

describe("undoToastBus", () => {
  it("delivers to the latest subscriber only and unsubscribes cleanly", async () => {
    const { showToast, subscribeToasts } = await import("./undoToastBus")
    const first = vi.fn()
    const second = vi.fn()
    const offFirst = subscribeToasts(first)
    const offSecond = subscribeToasts(second)
    showToast({ message: "Guardado" })
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith({ message: "Guardado", timeoutMs: 6000 })
    offFirst()
    showToast({ message: "Otra vez" })
    expect(second).toHaveBeenCalledTimes(2)
    offSecond()
    showToast({ message: "Nadie" })
    expect(second).toHaveBeenCalledTimes(2)
  })
})
