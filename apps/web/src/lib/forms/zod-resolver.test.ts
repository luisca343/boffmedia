import { describe, expect, it } from "vitest"
import { z } from "zod"
import { zodResolver } from "./zod-resolver"

const options = { fields: {}, names: undefined, shouldUseNativeValidation: false }

const schema = z
  .object({
    name: z.string().trim().min(1, "name required").min(3, "name too short"),
    password: z.string().min(1, "password required"),
    confirm: z.string(),
    tags: z.array(z.object({ label: z.string().min(1, "label required") })),
  })
  .refine((d) => d.password === d.confirm, { message: "passwords differ", path: ["confirm"] })

const valid = { name: " Ash ", password: "a", confirm: "a", tags: [{ label: "x" }] }

describe("zodResolver", () => {
  it("returns the parsed values when the form is valid", async () => {
    expect(await zodResolver(schema)(valid, undefined, options)).toEqual({
      values: { ...valid, name: "Ash" },
      errors: {},
    })
  })

  it("resolves with the first message of each field instead of rejecting", async () => {
    const { values, errors } = await zodResolver(schema)(
      { ...valid, name: "", password: "", confirm: "" },
      undefined,
      options,
    )
    expect(values).toEqual({})
    expect(errors).toMatchObject({ name: { message: "name required" }, password: { message: "password required" } })
  })

  it("puts a cross-field rule on the field its path names", async () => {
    const { errors } = await zodResolver(schema)({ ...valid, confirm: "b" }, undefined, options)
    expect(errors).toMatchObject({ confirm: { message: "passwords differ" } })
  })

  it("nests the errors of a list", async () => {
    const { errors } = await zodResolver(schema)({ ...valid, tags: [{ label: "x" }, { label: "" }] }, undefined, options)
    expect(errors).toMatchObject({ tags: [undefined, { label: { message: "label required" } }] })
  })
})
