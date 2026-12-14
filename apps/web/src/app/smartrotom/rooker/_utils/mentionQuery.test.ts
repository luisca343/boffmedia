import { describe, expect, it } from "vitest"
import { applyMention, mentionQuery } from "./mentionQuery"

describe("mentionQuery", () => {
  it("finds the token at the start of the text", () => {
    expect(mentionQuery("@ana", 4)).toEqual({ start: 0, end: 4, query: "ana" })
    expect(mentionQuery("@", 1)).toEqual({ start: 0, end: 1, query: "" })
  })

  it("finds it in the middle, reading only up to the caret", () => {
    expect(mentionQuery("hola @anabel que tal", 8)).toEqual({ start: 5, end: 8, query: "an" })
  })

  it("opens after punctuation and line breaks", () => {
    expect(mentionQuery("gracias, @ana", 13)?.query).toBe("ana")
    expect(mentionQuery("(@ana", 5)?.query).toBe("ana")
    expect(mentionQuery("uno\n@ana", 8)?.query).toBe("ana")
  })

  it("does not open for emails or a doubled @", () => {
    expect(mentionQuery("escribe a ana@mail.com", 12)).toBeNull()
    expect(mentionQuery("@@ana", 5)).toBeNull()
  })

  it("does not open when the caret is past a space or has no @", () => {
    expect(mentionQuery("@ana hola", 9)).toBeNull()
    expect(mentionQuery("hola ana", 8)).toBeNull()
    expect(mentionQuery("", 0)).toBeNull()
  })
})

describe("applyMention", () => {
  it("replaces the half-typed handle and puts the caret after one space", () => {
    const token = mentionQuery("hola @an", 8)!
    expect(applyMention("hola @an", token, "ana_k")).toEqual({ text: "hola @ana_k ", caret: 12 })
  })

  it("does not double the space when one follows already", () => {
    const token = mentionQuery("hola @an que tal", 8)!
    expect(applyMention("hola @an que tal", token, "ana")).toEqual({ text: "hola @ana que tal", caret: 10 })
  })
})
