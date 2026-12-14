import { describe, expect, it } from "vitest"
import { canPinFor, publishAsFor } from "./institutions"

describe("publishAsFor", () => {
  it("is empty for no roles, an unknown session and plain roles", () => {
    expect(publishAsFor(undefined)).toEqual([])
    expect(publishAsFor([])).toEqual([])
    expect(publishAsFor(["BOFF_ADMIN", "GOB_ALCALDE"])).toEqual([])
  })

  it("maps GOBIERNO to Gobierno and ROTOM_ADMIN to Liga", () => {
    expect(publishAsFor(["GOBIERNO"])).toEqual(["gobierno"])
    expect(publishAsFor(["ROTOM_ADMIN"])).toEqual(["liga"])
    expect(publishAsFor(["ROTOM_ADMIN", "GOBIERNO"])).toEqual(["gobierno", "liga"])
  })
})

describe("canPinFor", () => {
  it("pins only the trinos of an institution the roles hold", () => {
    expect(canPinFor("gobierno", ["GOBIERNO"])).toBe(true)
    expect(canPinFor("liga", ["GOBIERNO"])).toBe(false)
    expect(canPinFor(null, ["GOBIERNO", "ROTOM_ADMIN"])).toBe(false)
    expect(canPinFor("gobierno", undefined)).toBe(false)
  })
})
