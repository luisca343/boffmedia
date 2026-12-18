import { describe, expect, it } from "vitest"

import { UNEXPECTED_FAILURE, asFailure } from "./runtime"

describe("asFailure", () => {
  it("gives the neutral message for a bare string, undefined and {}", () => {
    for (const err of ["boom", undefined, null, {}, { message: "" }, { message: 3 }]) {
      const f = asFailure(err)
      expect(f.message).toBe(UNEXPECTED_FAILURE)
      expect(f.message).toBe("Ha ocurrido un error inesperado.")
      expect(f.message).not.toMatch(/sesión/)
      expect(f.needsSignin).toBe(false)
    }
  })

  it("keeps message, needs_signin and code of a real failure", () => {
    expect(asFailure({ message: "Hola", needs_signin: true, code: "cf_session" }))
      .toEqual({ message: "Hola", needsSignin: true, code: "cf_session" })
    expect(asFailure(new Error("Sin red")).message).toBe("Sin red")
  })
})
