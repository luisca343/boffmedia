import { describe, expect, it } from "vitest"
import { roadRestrictionErrorCode } from "@/services/mcef/mcefApi"
import { buildRestrictionAdd, buildRestrictionRemove, isAccessKey, reasonError, REASON_MAX } from "./restrictions"

const LINK = "0,0/s>40,0/w"
const ACCESS = "0,0/s"

describe("reasonError", () => {
  it("refuses an empty reason and one over the Roads limit", () => {
    expect(reasonError("   ")).toBe("required")
    expect(reasonError("x".repeat(REASON_MAX))).toBeNull()
    expect(reasonError("x".repeat(REASON_MAX + 1))).toBe("tooLong")
  })

  it("refuses the section sign and control characters", () => {
    expect(reasonError("Firme § 12")).toBe("forbidden")
    expect(reasonError("Firme\u0007")).toBe("forbidden")
    expect(reasonError("Firme 12")).toBeNull()
  })
})

describe("buildRestrictionAdd", () => {
  it("builds a manual cause with its direction and trimmed reason", () => {
    expect(buildRestrictionAdd({ expectedRevision: 3, key: LINK, direction: "ab", reason: "  Firme 12 " })).toEqual({
      ok: true,
      edit: { action: "restriction.add", expectedRevision: 3, key: LINK, cause: { kind: "manual", direction: "AB", reason: "Firme 12" } },
    })
  })

  it("maps both-way and the reverse direction to the wire names", () => {
    const both = buildRestrictionAdd({ expectedRevision: 1, key: LINK, direction: "both", reason: "Obra" })
    const back = buildRestrictionAdd({ expectedRevision: 1, key: LINK, direction: "ba", reason: "Obra" })
    expect(both.ok && both.edit.cause.direction).toBe("both")
    expect(back.ok && back.edit.cause.direction).toBe("BA")
  })

  it("refuses an access with a one-way direction", () => {
    expect(isAccessKey(ACCESS)).toBe(true)
    expect(buildRestrictionAdd({ expectedRevision: 1, key: ACCESS, direction: "ab", reason: "Obra" })).toEqual({ ok: false, error: "accessDirection" })
    expect(buildRestrictionAdd({ expectedRevision: 1, key: ACCESS, direction: "both", reason: "Obra" }).ok).toBe(true)
  })

  it("refuses a missing key, a missing revision and a bad reason before sending anything", () => {
    expect(buildRestrictionAdd({ expectedRevision: 1, key: null, direction: "both", reason: "Obra" })).toEqual({ ok: false, error: "key" })
    expect(buildRestrictionAdd({ expectedRevision: -1, key: LINK, direction: "both", reason: "Obra" })).toEqual({ ok: false, error: "revision" })
    expect(buildRestrictionAdd({ expectedRevision: 1, key: LINK, direction: "both", reason: "" })).toEqual({ ok: false, error: "reason" })
    expect(buildRestrictionAdd({ expectedRevision: 1, key: LINK, direction: "both", reason: "x".repeat(33) })).toEqual({ ok: false, error: "reasonTooLong" })
  })
})

describe("buildRestrictionRemove", () => {
  it("names exactly one cause of one key and the revision read", () => {
    expect(buildRestrictionRemove({ expectedRevision: 5, key: LINK, causeId: "cause:abc" })).toEqual({
      ok: true,
      edit: { action: "restriction.remove", expectedRevision: 5, key: LINK, causeId: "cause:abc" },
    })
  })

  it("refuses without a cause id", () => {
    expect(buildRestrictionRemove({ expectedRevision: 5, key: LINK, causeId: null })).toEqual({ ok: false, error: "causeId" })
  })
})

describe("roadRestrictionErrorCode", () => {
  it("reads the code in front of the Roads message", () => {
    expect(roadRestrictionErrorCode("[stale_revision] La red cambió. Vuelve a editar.")).toBe("stale_revision")
    expect(roadRestrictionErrorCode("[cause_not_found] La causa no existe en este tramo")).toBe("cause_not_found")
  })

  it("answers unknown for an old jar, a message with no code, or no message", () => {
    expect(roadRestrictionErrorCode("Espera al final de la obra")).toBe("unknown")
    expect(roadRestrictionErrorCode("[made_up] texto")).toBe("unknown")
    expect(roadRestrictionErrorCode(undefined)).toBe("unknown")
  })
})
