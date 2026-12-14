import { describe, expect, it } from "vitest"
import { linkify } from "./linkify"

const tags = (text: string) =>
  linkify(text)
    .filter((s) => s.type === "tag")
    .map((s) => (s as { tag: string }).tag)
const mentions = (text: string) =>
  linkify(text)
    .filter((s) => s.type === "mention")
    .map((s) => (s as { handle: string }).handle)

describe("linkify", () => {
  it("keeps plain text as one segment", () => {
    expect(linkify("hola nido")).toEqual([{ type: "text", value: "hola nido" }])
    expect(linkify("")).toEqual([])
  })

  it.each([",", ".", "!", "?", ")"])("leaves trailing %s outside a tag", (p) => {
    const segs = linkify(`vamos #nido${p} ya`)
    expect(segs).toEqual([
      { type: "text", value: "vamos " },
      { type: "tag", value: "#nido", tag: "nido" },
      { type: "text", value: `${p} ya` },
    ])
  })

  it.each([",", ".", "!", "?", ")"])("leaves trailing %s outside a mention", (p) => {
    const segs = linkify(`gracias @leya${p}`)
    expect(segs).toEqual([
      { type: "text", value: "gracias " },
      { type: "mention", value: "@leya", handle: "leya" },
      { type: "text", value: p },
    ])
  })

  it("accepts accents and underscores in tags", () => {
    expect(tags("#PokédexViva y #mi_tag y #Ñandú")).toEqual(["PokédexViva", "mi_tag", "Ñandú"])
  })

  it("links adjacent tags", () => {
    expect(tags("#uno #dos")).toEqual(["uno", "dos"])
    expect(tags("#uno,#dos")).toEqual(["uno", "dos"])
    expect(tags("#uno#dos")).toEqual(["uno", "dos"])
  })

  it("does not link a bare # or @", () => {
    expect(tags("# solo")).toEqual([])
    expect(mentions("@ solo")).toEqual([])
  })

  it("does not link e-mail addresses", () => {
    expect(mentions("escribe a leya@correo.com ya")).toEqual([])
    expect(linkify("leya@correo.com")).toEqual([{ type: "text", value: "leya@correo.com" }])
  })

  it("links a mention after punctuation and at the start", () => {
    expect(mentions("@leya hola")).toEqual(["leya"])
    expect(mentions("(@leya)")).toEqual(["leya"])
    expect(mentions("hola,@leya")).toEqual(["leya"])
  })

  it("lowers the handle but keeps the text as written", () => {
    expect(linkify("@Leya")).toEqual([{ type: "mention", value: "@Leya", handle: "leya" }])
  })

  it("respects the handle length 3 to 32", () => {
    expect(mentions("@ab")).toEqual([])
    expect(mentions("@abc")).toEqual(["abc"])
    expect(mentions(`@${"a".repeat(32)}`)).toEqual(["a".repeat(32)])
    expect(mentions(`@${"a".repeat(33)}`)).toEqual([])
  })

  it("round-trips: joining the segments gives the original text", () => {
    const text = "Hola @leya, mira #nido! (y #otro.) leya@correo.com @x"
    expect(
      linkify(text)
        .map((s) => s.value)
        .join(""),
    ).toBe(text)
  })
})
