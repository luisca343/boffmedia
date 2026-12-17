import { describe, expect, it } from "vitest"
import { gpsErrorKey, previewIsStale } from "./errors"

describe("gpsErrorKey", () => {
  it("maps every route code to its copy", () => {
    expect(gpsErrorKey("no_network")).toBe("errors.noNetwork")
    expect(gpsErrorKey("stale_network")).toBe("errors.staleNetwork")
    expect(gpsErrorKey("off_road")).toBe("errors.offRoad")
    expect(gpsErrorKey("unreachable")).toBe("errors.unreachable")
    expect(gpsErrorKey("no_access")).toBe("errors.noAccess")
    expect(gpsErrorKey("stale_preview")).toBe("errors.stalePreview")
    expect(gpsErrorKey("unknown_vehicle")).toBe("errors.unknownVehicle")
    expect(gpsErrorKey("phone_closed")).toBe("errors.phoneClosed")
  })

  it("uses the generic copy for anything unexpected", () => {
    expect(gpsErrorKey("unknown")).toBe("errors.generic")
    expect(gpsErrorKey("bad_request")).toBe("errors.generic")
  })
})

describe("previewIsStale", () => {
  it("drops the preview on a changed network, a changed preview or a vanished vehicle", () => {
    expect(previewIsStale("stale_preview")).toBe(true)
    expect(previewIsStale("stale_network")).toBe(true)
    expect(previewIsStale("unknown_vehicle")).toBe(true)
    expect(previewIsStale("off_road")).toBe(false)
  })
})
