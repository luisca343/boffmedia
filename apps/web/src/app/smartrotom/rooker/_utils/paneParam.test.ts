import { describe, expect, it } from "vitest"
import { parsePane, samePane, serializePane } from "./paneParam"

describe("parsePane", () => {
  it("reads a thread and a profile", () => {
    expect(parsePane("t:42")).toEqual({ kind: "thread", id: 42 })
    expect(parsePane("u:leya_neko")).toEqual({ kind: "profile", handle: "leya_neko" })
  })

  it("rejects invalid ids", () => {
    for (const raw of ["t:", "t:0", "t:-3", "t:1.5", "t:abc", "t:007", "t:12345678901", "t:4 2"]) {
      expect(parsePane(raw)).toBeNull()
    }
  })

  it("rejects invalid handles", () => {
    for (const raw of ["u:", "u:ab", "u:Leya", "u:con espacio", "u:a-b-c", `u:${"x".repeat(33)}`, "u:@leya"]) {
      expect(parsePane(raw)).toBeNull()
    }
  })

  it("gives null for unknown prefixes and non-values", () => {
    expect(parsePane(null)).toBeNull()
    expect(parsePane(undefined)).toBeNull()
    expect(parsePane("")).toBeNull()
    expect(parsePane("x:1")).toBeNull()
    expect(parsePane("t")).toBeNull()
  })

  it("reads a follow list", () => {
    expect(parsePane("l:leya_neko:seguidores")).toEqual({ kind: "list", handle: "leya_neko", tab: "seguidores" })
    expect(parsePane("l:leya_neko:siguiendo")).toEqual({ kind: "list", handle: "leya_neko", tab: "siguiendo" })
  })

  it("rejects an invalid follow list", () => {
    for (const raw of [
      "l:",
      "l:leya_neko",
      "l:leya_neko:",
      "l:leya_neko:amigos",
      "l:leya_neko:Seguidores",
      "l:Leya:seguidores",
      "l:ab:seguidores",
      "l::seguidores",
      "l:leya_neko:seguidores:x",
    ]) {
      expect(parsePane(raw)).toBeNull()
    }
  })
})

describe("serializePane", () => {
  it("round trips", () => {
    for (const raw of ["t:7", "u:srkamina", "t:1234567890", "l:srkamina:seguidores", "l:srkamina:siguiendo"]) {
      const pane = parsePane(raw)
      expect(pane).not.toBeNull()
      expect(serializePane(pane!)).toBe(raw)
    }
  })

  it("compares panes by address", () => {
    expect(samePane(parsePane("t:5"), parsePane("t:5"))).toBe(true)
    expect(samePane(parsePane("t:5"), parsePane("t:6"))).toBe(false)
    expect(samePane(null, null)).toBe(true)
    expect(samePane(parsePane("t:5"), null)).toBe(false)
    expect(samePane(parsePane("l:leya_neko:seguidores"), parsePane("l:leya_neko:siguiendo"))).toBe(false)
    expect(samePane(parsePane("l:leya_neko:seguidores"), parsePane("l:leya_neko:seguidores"))).toBe(true)
  })
})
