import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createSpawnReader, SPAWN_REFRESH_MS, type SpawnReaderState } from "./spawnReader"
import type { PossibleSpawn } from "../_components/PossibleSpawns"

const spawn = (dex: number): PossibleSpawn =>
  ({ dex, species: `s${dex}`, form: "", palette: "none", rarity: 1, percentage: 1, spriteUrl: "" }) as PossibleSpawn

const PLACEHOLDER = [spawn(900)]
const READ_MS = 200

type Step = PossibleSpawn[] | "fail"

/** A reader over a scripted game: each read takes READ_MS and yields the next step (the last one repeats). */
function setup(steps: Step[], inGame = true) {
  let calls = 0
  let inFlight = 0
  let maxInFlight = 0
  const states: SpawnReaderState[] = []
  const reader = createSpawnReader({
    read: async () => {
      const step = steps[Math.min(calls, steps.length - 1)]
      calls++
      inFlight++
      maxInFlight = Math.max(maxInFlight, inFlight)
      await new Promise((resolve) => setTimeout(resolve, READ_MS))
      inFlight--
      return step === "fail" ? { error: true } : { data: step }
    },
    inGame: () => inGame,
    placeholder: PLACEHOLDER,
    now: () => Date.now(),
    setTimer: (run, ms) => setTimeout(run, ms),
    clearTimer: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
    onChange: (state) => states.push(state),
  })
  return { reader, states, calls: () => calls, maxInFlight: () => maxInFlight }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date("2026-12-10T10:00:00Z"))
})
afterEach(() => vi.useRealTimers())

describe("createSpawnReader", () => {
  it("B-20: reads once per 30 s and never overlaps, even with refresh() calls on top", async () => {
    const { reader, calls, maxInFlight } = setup([[spawn(1)]])
    reader.start()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(calls()).toBe(1)
    void reader.refresh()
    void reader.refresh()
    void reader.refresh()
    await vi.advanceTimersByTimeAsync(READ_MS * 2)
    expect(maxInFlight()).toBe(1)
    const afterManual = calls()
    await vi.advanceTimersByTimeAsync(120_000)
    // A read at most every 30 s after each one settles: 120 s holds 3 or 4, never more.
    const scheduled = calls() - afterManual
    expect(scheduled).toBeGreaterThanOrEqual(3)
    expect(scheduled).toBeLessThanOrEqual(4)
    expect(maxInFlight()).toBe(1)
    reader.stop()
  })

  it("B-20: refresh() while a read is in flight returns that same promise", async () => {
    const { reader, calls } = setup([[spawn(1)]])
    reader.start()
    const a = reader.refresh()
    const b = reader.refresh()
    expect(a).toBe(b)
    await vi.advanceTimersByTimeAsync(READ_MS + 10)
    expect(calls()).toBe(1)
    reader.stop()
  })

  it("B-21: a failed read after a good one keeps the list, marks it stale and retries next cycle", async () => {
    const { reader, calls } = setup([[spawn(1), spawn(2)], "fail", [spawn(1)]])
    reader.start()
    await vi.advanceTimersByTimeAsync(READ_MS + 10)
    expect(reader.getState().stale).toBe(false)
    await vi.advanceTimersByTimeAsync(SPAWN_REFRESH_MS + READ_MS + 10)
    const failed = reader.getState()
    expect(failed.stale).toBe(true)
    expect(failed.lost).toBe(false)
    expect(failed.feed).toMatchObject({ state: "ready", sample: false })
    expect(failed.feed.state === "ready" && failed.feed.spawns).toHaveLength(2)
    const lastReadAt = failed.lastReadAt
    await vi.advanceTimersByTimeAsync(SPAWN_REFRESH_MS + READ_MS + 10)
    expect(calls()).toBe(3)
    expect(reader.getState().stale).toBe(false)
    expect(reader.getState().lastReadAt).toBeGreaterThan(lastReadAt as number)
    reader.stop()
  })

  it("B-22: a failed first read is lost, with no spawns and never the placeholder", async () => {
    const { reader } = setup(["fail"])
    reader.start()
    await vi.advanceTimersByTimeAsync(READ_MS + 10)
    const state = reader.getState()
    expect(state.lost).toBe(true)
    expect(state.stale).toBe(false)
    expect(state.feed).toEqual({ state: "ready", spawns: [], sample: false })
    reader.stop()
  })

  it("B-23: outside the game it serves the placeholder once and runs no timer", async () => {
    const { reader, calls, states } = setup([[spawn(1)]], false)
    reader.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(reader.getState().feed).toEqual({ state: "ready", spawns: PLACEHOLDER, sample: true })
    expect(calls()).toBe(0)
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(SPAWN_REFRESH_MS * 3)
    expect(calls()).toBe(0)
    expect(states.length).toBeGreaterThan(0)
    reader.stop()
  })

  it("moves changedAt only when the key set changes", async () => {
    const { reader } = setup([[spawn(1), spawn(2)], [spawn(2), spawn(1)], [spawn(1), spawn(3)]])
    reader.start()
    await vi.advanceTimersByTimeAsync(READ_MS + 10)
    expect(reader.getState().changedAt).toBeNull()
    expect(reader.getState().prevKeys).toBeNull()
    await vi.advanceTimersByTimeAsync(SPAWN_REFRESH_MS + READ_MS + 10)
    expect(reader.getState().changedAt).toBeNull()
    expect(reader.getState().prevKeys?.size).toBe(2)
    await vi.advanceTimersByTimeAsync(SPAWN_REFRESH_MS + READ_MS + 10)
    expect(reader.getState().changedAt).not.toBeNull()
    reader.stop()
  })

  it("stop() cancels the pending timer", async () => {
    const { reader, calls } = setup([[spawn(1)]])
    reader.start()
    await vi.advanceTimersByTimeAsync(READ_MS + 10)
    reader.stop()
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(SPAWN_REFRESH_MS * 2)
    expect(calls()).toBe(1)
  })
})
