import { describe, expect, it } from "vitest"
import { garageErrorKey, needsRefetch } from "./errors"

describe("garageErrorKey", () => {
  it("maps each contract code to its copy", () => {
    expect(garageErrorKey("phone_closed")).toBe("errors.phoneClosed")
    expect(garageErrorKey("no_client")).toBe("errors.noClient")
    expect(garageErrorKey("unknown_vehicle")).toBe("errors.unknownVehicle")
    expect(garageErrorKey("stale_revision")).toBe("errors.stale")
    expect(garageErrorKey("unknown")).toBe("errors.network")
  })

  it("falls back to the generic copy for codes this screen does not own", () => {
    expect(garageErrorKey("bad_request")).toBe("errors.generic")
    expect(garageErrorKey("off_road")).toBe("errors.generic")
  })
})

describe("needsRefetch", () => {
  it("refetches on a stale revision or an unknown ref only", () => {
    expect(needsRefetch("stale_revision")).toBe(true)
    expect(needsRefetch("unknown_vehicle")).toBe(true)
    expect(needsRefetch("phone_closed")).toBe(false)
  })
})
