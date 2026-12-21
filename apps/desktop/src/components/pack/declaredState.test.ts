import { describe, expect, it } from "vitest"

import { declaredState } from "./usePackContent"

describe("declaredState", () => {
  it("prefers the marker row", () => {
    expect(declaredState({ enabled: false, installed: true }, { enabled: true })).toEqual({ enabled: false, installed: true })
  })
  it("takes a parked file's state from the disk scan when the marker has no row", () => {
    expect(declaredState(undefined, { enabled: false })).toEqual({ enabled: false, installed: true })
  })
  it("is wanted and missing when neither source knows the file", () => {
    expect(declaredState(undefined, undefined)).toEqual({ enabled: true, installed: false })
  })
})
