import { describe, expect, it } from "vitest"
import { listTools } from "@boffmedia/tool-kit"

// Importing the registration registers every manifest the launcher lists.
import "../../register-tools"

const ADMIN_ONLY = ["misc.biblioteca", "misc.myrient"]

describe("desktop tool listing", () => {
  it("hides the admin-only ROM tools from a player", () => {
    const ids = listTools({ roles: ["PLAYER"] }).map((t) => t.id)
    for (const id of ADMIN_ONLY) expect(ids).not.toContain(id)
  })

  it("hides them when the roles are unknown (offline, signing in)", () => {
    const ids = listTools({ roles: undefined }).map((t) => t.id)
    for (const id of ADMIN_ONLY) expect(ids).not.toContain(id)
  })

  it("lists them to an admin", () => {
    const ids = listTools({ roles: ["BOFF_ADMIN"] }).map((t) => t.id)
    for (const id of ADMIN_ONLY) expect(ids).toContain(id)
  })
})
