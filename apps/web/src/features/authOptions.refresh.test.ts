import { beforeEach, describe, expect, it, vi } from "vitest"

const boffPOST = vi.fn()
vi.mock("@/services/boffAPI", () => ({ boffPOST: (...args: unknown[]) => boffPOST(...args) }))
vi.mock("@/config/env", () => ({ env: { NEXT_PUBLIC_URL: "https://example.test", NODE_ENV: "test" } }))

const { refreshOnce } = await import("./authOptions")

const ok = { success: true, data: { access_token: "a2", refresh_token: "r2" } }

describe("refreshOnce", () => {
  beforeEach(() => boffPOST.mockReset())

  it("spends a refresh token once: concurrent and later callers get the same pair", async () => {
    boffPOST.mockResolvedValue(ok)
    const [a, b] = await Promise.all([refreshOnce("r1-concurrent"), refreshOnce("r1-concurrent")])
    const later = await refreshOnce("r1-concurrent")
    expect(boffPOST).toHaveBeenCalledTimes(1)
    expect(a).toBe(ok)
    expect(b).toBe(ok)
    expect(later).toBe(ok)
  })

  it("retries after a non-terminal failure", async () => {
    boffPOST.mockResolvedValueOnce({ success: false, code: "INTERNAL_SERVER_ERROR" }).mockResolvedValueOnce(ok)
    await refreshOnce("r1-busy")
    await new Promise((r) => setTimeout(r, 0))
    expect(await refreshOnce("r1-busy")).toBe(ok)
    expect(boffPOST).toHaveBeenCalledTimes(2)
  })

  it("retries after a network error", async () => {
    boffPOST.mockRejectedValueOnce(new Error("ECONNREFUSED")).mockResolvedValueOnce(ok)
    await expect(refreshOnce("r1-down")).rejects.toThrow()
    await new Promise((r) => setTimeout(r, 0))
    expect(await refreshOnce("r1-down")).toBe(ok)
  })

  it("remembers a terminal answer instead of asking again", async () => {
    const dead = { success: false, code: "AUTH_REFRESH_REUSE_DETECTED" }
    boffPOST.mockResolvedValue(dead)
    await refreshOnce("r1-dead")
    await new Promise((r) => setTimeout(r, 0))
    expect(await refreshOnce("r1-dead")).toBe(dead)
    expect(boffPOST).toHaveBeenCalledTimes(1)
  })
})
