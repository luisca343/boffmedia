import { describe, expect, it } from "vitest"
import {
  canViewerAccessTool,
  ownAccess,
  resolveEffectiveAccess,
  toAccessMap,
  childrenOf,
  isKnownToolId,
} from "../index"

describe("tool access resolver", () => {
  it("defaults to enabled with no map", () => {
    expect(resolveEffectiveAccess("pokemon.vgc-calc")).toBe("enabled")
    expect(resolveEffectiveAccess("pokemon.vgc-calc", null)).toBe("enabled")
    expect(canViewerAccessTool("pokemon.vgc-calc", {})).toBe(true)
  })
  it("override wins over default", () => {
    expect(ownAccess("pokemon.vgc-calc", { "pokemon.vgc-calc": "staff" })).toBe("staff")
  })
  it("parent disabled disables child", () => {
    expect(resolveEffectiveAccess("pokemon.tcgpocket.cards", { "pokemon.tcgpocket": "disabled" })).toBe("disabled")
  })
  it("parent staff + child enabled -> staff", () => {
    const map = { "pokemon.tcgpocket": "staff", "pokemon.tcgpocket.cards": "enabled" } as const
    expect(resolveEffectiveAccess("pokemon.tcgpocket.cards", map)).toBe("staff")
  })
  it("child disabled under enabled parent", () => {
    const map = { "pokemon.tcgpocket.packs": "disabled" } as const
    expect(resolveEffectiveAccess("pokemon.tcgpocket.packs", map)).toBe("disabled")
    expect(resolveEffectiveAccess("pokemon.tcgpocket", map)).toBe("enabled")
  })
  it("staff visible only with BOFF_ADMIN", () => {
    const access = { "misc.keys": "staff" } as const
    expect(canViewerAccessTool("misc.keys", { access, roles: ["BOFF_ADMIN"] })).toBe(true)
    expect(canViewerAccessTool("misc.keys", { access, roles: ["USER"] })).toBe(false)
  })
  it("roles undefined hides staff", () => {
    expect(canViewerAccessTool("misc.keys", { access: { "misc.keys": "staff" } })).toBe(false)
  })
  it("disabled hides even from admin", () => {
    expect(canViewerAccessTool("misc.keys", { access: { "misc.keys": "disabled" }, roles: ["BOFF_ADMIN"] })).toBe(false)
  })
  it("unknown id -> disabled", () => {
    expect(resolveEffectiveAccess("nope.nothing")).toBe("disabled")
    expect(canViewerAccessTool("nope.nothing", { roles: ["BOFF_ADMIN"] })).toBe(false)
    expect(isKnownToolId("nope.nothing")).toBe(false)
  })
  it("toAccessMap ignores unknown ids", () => {
    expect(toAccessMap([{ toolId: "misc.keys", state: "staff" }, { toolId: "x.y", state: "disabled" }])).toEqual({
      "misc.keys": "staff",
    })
    expect(toAccessMap(null)).toEqual({})
  })
  it("childrenOf lists tcgpocket children", () => {
    expect(childrenOf("pokemon.tcgpocket")).toHaveLength(4)
  })
})
