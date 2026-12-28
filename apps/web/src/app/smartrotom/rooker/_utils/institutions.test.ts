import { describe, expect, it } from "vitest"
import { canPinFor, publishAsFor } from "./institutions"

describe("publishAsFor", () => {
  it("is empty for no roles, an unknown session and plain roles", () => {
    expect(publishAsFor(undefined)).toEqual([])
    expect(publishAsFor([])).toEqual([])
    expect(publishAsFor(["BOFF_ADMIN", "WINGULL2_ALCALDE"])).toEqual([])
  })

  it("maps WINGULL2_GOBIERNO to Gobierno and WINGULL2_ADMIN to Liga", () => {
    expect(publishAsFor(["WINGULL2_GOBIERNO"])).toEqual(["gobierno"])
    expect(publishAsFor(["WINGULL2_ADMIN"])).toEqual(["liga"])
    expect(publishAsFor(["WINGULL2_ADMIN", "WINGULL2_GOBIERNO"])).toEqual(["gobierno", "liga"])
  })
})

describe("canPinFor", () => {
  it("pins only the trinos of an institution the roles hold", () => {
    expect(canPinFor("gobierno", ["WINGULL2_GOBIERNO"])).toBe(true)
    expect(canPinFor("liga", ["WINGULL2_GOBIERNO"])).toBe(false)
    expect(canPinFor(null, ["WINGULL2_GOBIERNO", "WINGULL2_ADMIN"])).toBe(false)
    expect(canPinFor("gobierno", undefined)).toBe(false)
  })
})
