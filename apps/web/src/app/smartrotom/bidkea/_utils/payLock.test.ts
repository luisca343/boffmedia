import { describe, expect, it } from "vitest"
import { withPayLock, type PayLocks } from "./payLock"

/** Web Locks as the browser gives them: one holder per name, the rest queue in order. */
function fakeLocks(): PayLocks & { names: string[] } {
  const queues = new Map<string, Promise<unknown>>()
  const names: string[] = []
  return {
    names,
    request<T>(name: string, callback: () => Promise<T>): Promise<T> {
      names.push(name)
      const before = queues.get(name) ?? Promise.resolve()
      const mine = before.then(callback, callback)
      queues.set(
        name,
        mine.catch(() => undefined),
      )
      return mine
    },
  }
}

describe("withPayLock (W-M1: two tabs never decide a payment at the same time)", () => {
  it("runs two presses of one player one after the other", async () => {
    const locks = fakeLocks()
    const log: string[] = []
    let release!: () => void
    const first = withPayLock(
      "u1",
      async () => {
        log.push("A starts")
        await new Promise<void>((resolve) => (release = resolve))
        log.push("A ends")
      },
      locks,
    )
    const second = withPayLock(
      "u1",
      async () => {
        log.push("B starts")
      },
      locks,
    )
    await Promise.resolve()
    expect(log).toEqual(["A starts"])
    release()
    await Promise.all([first, second])
    expect(log).toEqual(["A starts", "A ends", "B starts"])
    expect(locks.names).toEqual(["bidkea.pay.u1", "bidkea.pay.u1"])
  })

  it("answers with the press's own result", async () => {
    expect(await withPayLock("u1", async () => 7, fakeLocks())).toBe(7)
  })

  it("runs the press unlocked where Web Locks do not exist", async () => {
    expect(await withPayLock("u1", async () => "ran", undefined)).toBe("ran")
  })
})
