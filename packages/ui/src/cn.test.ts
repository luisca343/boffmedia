import { describe, expect, it } from "vitest"
import { boxShadow, fontSize, letterSpacing, zIndex } from "../../tailwind-config/base"
import { cn, SCALE_KEYS } from "./cn"

describe("cn scale keys", () => {
  it("lists exactly the keys @boffmedia/tailwind-config defines", () => {
    expect([...SCALE_KEYS.fontSize].sort()).toEqual(Object.keys(fontSize).sort())
    expect([...SCALE_KEYS.letterSpacing].sort()).toEqual(Object.keys(letterSpacing).sort())
    expect([...SCALE_KEYS.boxShadow].sort()).toEqual(Object.keys(boxShadow).sort())
    expect([...SCALE_KEYS.zIndex].sort()).toEqual(Object.keys(zIndex).sort())
  })

  it("treats a type step as a font size, not a colour", () => {
    expect(cn("text-txt text-12")).toBe("text-txt text-12")
    // A step and an arbitrary size are the same group, so the later one wins.
    const arbitrary = "text-" + "[0.875rem]"
    expect(cn("text-12", arbitrary)).toBe(arbitrary)
    expect(cn(arbitrary, "text-12/none")).toBe("text-12/none")
  })

  it("lets a caller override tracking, elevation and layer", () => {
    expect(cn("tracking-caps", "tracking-display")).toBe("tracking-display")
    expect(cn("shadow-raise", "shadow-overlay")).toBe("shadow-overlay")
    expect(cn("z-float", "z-[1200]")).toBe("z-[1200]")
  })
})
