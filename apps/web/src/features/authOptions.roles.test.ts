import { describe, expect, it, vi } from "vitest"

vi.mock("@/services/boffAPI", () => ({ boffPOST: vi.fn() }))
vi.mock("@/config/env", () => ({ env: { NEXT_PUBLIC_URL: "https://example.test", NODE_ENV: "test" } }))

const { authOptions } = await import("./authOptions")

const rolesOf = async (roles: unknown) => {
  const session = authOptions.callbacks!.session!
  const args = { session: { user: {}, expires: "" }, token: { id: "1", roles } }
  return ((await session(args as unknown as Parameters<typeof session>[0])) as { user: { roles: string[] } }).user.roles
}

describe("session roles", () => {
  it("reads a cookie made before the roles were renamed", async () => {
    expect(await rolesOf(["BOFF_ADMIN", "ROTOM_ADMIN", "GOB_ALCALDE"])).toEqual(["BOFF_ADMIN", "WINGULL2_ADMIN", "WINGULL2_ALCALDE"])
  })

  it("keeps one name when the API sends both", async () => {
    expect(await rolesOf(["WINGULL2_ADMIN", "ROTOM_ADMIN"])).toEqual(["WINGULL2_ADMIN"])
  })

  it("gives no role to a session without them", async () => {
    expect(await rolesOf(undefined)).toEqual([])
  })
})
