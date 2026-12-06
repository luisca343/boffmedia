import { describe, expect, it } from "vitest"
import {
  animation,
  boxShadow,
  cutLadder,
  fontSize,
  letterSpacing,
  opacity,
  scanlineUtilities,
  spacing,
  transitionDuration,
  transitionTimingFunction,
  zIndex,
} from "../../tailwind-config/base"
import { cn, SCALE_KEYS } from "./cn"

describe("cn scale keys", () => {
  it("lists exactly the keys @boffmedia/tailwind-config defines", () => {
    expect([...SCALE_KEYS.fontSize].sort()).toEqual(Object.keys(fontSize).sort())
    expect([...SCALE_KEYS.letterSpacing].sort()).toEqual(Object.keys(letterSpacing).sort())
    expect([...SCALE_KEYS.boxShadow].sort()).toEqual(Object.keys(boxShadow).sort())
    expect([...SCALE_KEYS.zIndex].sort()).toEqual(Object.keys(zIndex).sort())
    expect([...SCALE_KEYS.transitionDuration].sort()).toEqual(Object.keys(transitionDuration).sort())
    expect([...SCALE_KEYS.transitionTimingFunction].sort()).toEqual(Object.keys(transitionTimingFunction).sort())
    expect([...SCALE_KEYS.opacity].sort()).toEqual(Object.keys(opacity).sort())
    expect([...SCALE_KEYS.animation].sort()).toEqual(Object.keys(animation).sort())
    expect([...SCALE_KEYS.control].sort()).toEqual(Object.keys(spacing).sort())
    expect({
      chamfer: [...SCALE_KEYS.cut.chamfer],
      corner: [...SCALE_KEYS.cut.corner],
      slant: [...SCALE_KEYS.cut.slant],
      seal: [...SCALE_KEYS.cut.seal],
    }).toEqual({
      chamfer: [...cutLadder.chamfer],
      corner: [...cutLadder.corner],
      slant: [...cutLadder.slant],
      seal: [...cutLadder.seal],
    })
  })

  it("lists the scanline utilities and the local paint layers", () => {
    expect([...SCALE_KEYS.scanlines]).toEqual([...scanlineUtilities])
    for (const n of ["0", "1", "2", "3", "4", "5", "6"]) expect(SCALE_KEYS.zIndex).toContain(`local-${n}`)
    expect([...SCALE_KEYS.cut.seal]).toEqual([...cutLadder.seal])
    expect([...cutLadder.seal]).toEqual(["4", "8", "12"])
  })

  it("merges scanlines, local layers and the seal-12 rung", () => {
    expect(cn("scanlines", "scanlines-soft")).toBe("scanlines-soft")
    expect(cn("z-local-1", "z-local-2")).toBe("z-local-2")
    expect(cn("z-dropdown", "z-local-1")).toBe("z-local-1")
    expect(cn("seal-8", "seal-12")).toBe("seal-12")
    expect(cn("slant-4", "seal-12")).toBe("seal-12")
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

  it("merges the motion, disabled and cut-ladder utilities", () => {
    expect(cn("chamfer-4", "chamfer-8")).toBe("chamfer-8")
    expect(cn("duration-fast", "duration-med")).toBe("duration-med")
    expect(cn("opacity-50", "opacity-disabled")).toBe("opacity-disabled")
    expect(cn("slant-4", "seal-8")).toBe("seal-8")
    expect(cn("slant-4", "slant-16")).toBe("slant-16")
  })

  it("merges the control height scale", () => {
    expect(cn("h-control-md", "h-control-sm")).toBe("h-control-sm")
    expect(cn("min-h-control-md", "min-h-control-lg")).toBe("min-h-control-lg")
    expect(cn("w-control-md", "w-control-sm")).toBe("w-control-sm")
    expect(cn("min-w-control-sm", "min-w-control-lg")).toBe("min-w-control-lg")
    expect(cn("size-control-md", "size-control-sm")).toBe("size-control-sm")
    expect(cn("h-control-md", "h-10")).toBe("h-10")
  })
})
