import { describe, expect, it } from "vitest"
import { starKeyValue } from "./catalog-util"

describe("starKeyValue", () => {
  it.each([
    ["ArrowRight", 3, 3.5],
    ["ArrowUp", 3, 3.5],
    ["ArrowLeft", 3, 2.5],
    ["ArrowDown", 3, 2.5],
    ["PageUp", 3, 4],
    ["PageDown", 3, 2],
    ["Home", 3, 0],
    ["End", 3, 5],
    ["ArrowRight", 5, 5],
    ["ArrowLeft", 0, 0],
    ["PageUp", 4.5, 5],
    ["PageDown", 0.5, 0],
  ])("%s at %s gives %s", (key, value, expected) => {
    expect(starKeyValue(key, value)).toBe(expected)
  })
  it("ignores other keys", () => {
    expect(starKeyValue("Enter", 3)).toBeNull()
    expect(starKeyValue("a", 3)).toBeNull()
  })
})
