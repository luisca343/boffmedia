import { describe, expect, it } from "vitest"

import { UNEXPECTED_FAILURE, asFailure } from "../../runtime"
import { failureReason, toOpError } from "./updateFailure"

const t = (key: string) => `«${key}»`
const SIGN_IN_SENTENCE = UNEXPECTED_FAILURE

describe("updateFailure", () => {
  it("maps file_in_use to its reason", () => {
    expect(failureReason({ code: "file_in_use", message: "No se pudo sustituir el archivo: os error 32" }, t))
      .toBe("«errFileInUse»")
  })

  it("shows a coded-less message as is", () => {
    expect(failureReason({ message: "El hash no coincide" }, t)).toBe("El hash no coincide")
    expect(failureReason({ code: "something_new", message: "Texto del backend" }, t)).toBe("Texto del backend")
  })

  it("falls back to updateError for no message and for UNEXPECTED_FAILURE", () => {
    expect(failureReason({ message: "" }, t)).toBe("«updateError»")
    expect(failureReason({ message: "   " }, t)).toBe("«updateError»")
    expect(failureReason({ message: UNEXPECTED_FAILURE }, t)).toBe("«updateError»")
    expect(failureReason(toOpError(asFailure("boom")), t)).not.toBe(SIGN_IN_SENTENCE)
  })

  it("maps each cf_* code to its own reason", () => {
    const reasons = ["cf_session", "cf_unavailable", "cf_restricted", "cf_invalid"].map(code =>
      failureReason({ code, message: "texto del backend" }, t))
    expect(reasons).toEqual(["«errCfSession»", "«errCfUnavailable»", "«errCfRestricted»", "«errCfInvalid»"])
  })

  it("toOpError reads plain asFailure objects and Error instances", () => {
    expect(toOpError(asFailure({ message: "falló", code: "file_in_use", needs_signin: false })))
      .toEqual({ code: "file_in_use", message: "falló" })
    expect(toOpError(new Error("Sin red"))).toEqual({ code: undefined, message: "Sin red" })
    expect(toOpError(undefined)).toEqual({ code: undefined, message: "" })
    expect(toOpError("texto")).toEqual({ code: undefined, message: "" })
  })

  it("never shows the sign-in sentence for a failure that has no message", () => {
    for (const err of ["x", undefined, null, {}, new Error("")]) {
      expect(failureReason(toOpError(asFailure(err)), t)).toBe("«updateError»")
    }
  })
})
