import { describe, expect, it, vi } from "vitest"
import { OPEN_ALL_MAX, runOpenAll } from "./openAll"

describe("runOpenAll", () => {
  it("opens every box when the player owns fewer than the cap", async () => {
    const openOne = vi.fn(async (i: number) => i)
    const res = await runOpenAll({ owned: 5, openOne })
    expect(openOne).toHaveBeenCalledTimes(5)
    expect(res.opened).toEqual([0, 1, 2, 3, 4])
    expect(res.error).toBeNull()
  })

  it("caps at 5 when the player owns more", async () => {
    const openOne = vi.fn(async (i: number) => i)
    const res = await runOpenAll({ owned: 7, openOne })
    expect(OPEN_ALL_MAX).toBe(5)
    expect(openOne).toHaveBeenCalledTimes(5)
    expect(res.opened).toEqual([0, 1, 2, 3, 4])
  })

  it("stops at the first failure and keeps what was opened", async () => {
    const boom = new Error("429")
    const openOne = vi.fn(async (i: number) => {
      if (i === 2) throw boom
      return i
    })
    const res = await runOpenAll({ owned: 10, openOne })
    expect(openOne).toHaveBeenCalledTimes(3)
    expect(res.opened).toEqual([0, 1])
    expect(res.error).toBe(boom)
  })

  it("sends no request when nothing is owned", async () => {
    const openOne = vi.fn(async () => 1)
    const res = await runOpenAll({ owned: 0, openOne })
    expect(openOne).not.toHaveBeenCalled()
    expect(res).toEqual({ opened: [], error: null })
  })

  it("never runs two opens at once", async () => {
    let running = 0
    let peak = 0
    const openOne = async (i: number) => {
      running++
      peak = Math.max(peak, running)
      await Promise.resolve()
      running--
      return i
    }
    await runOpenAll({ owned: 4, openOne })
    expect(peak).toBe(1)
  })

  it("reports progress after each open", async () => {
    const onProgress = vi.fn()
    await runOpenAll({ owned: 3, openOne: async (i) => i, onProgress })
    expect(onProgress.mock.calls).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ])
  })
})
