import { describe, expect, it } from "vitest"
import { FIT, pathLength, pointAlong, viewBox, zoomIn, zoomOut } from "./geometry"

describe("geometría del plano", () => {
  it("un punto a un porcentaje sigue la longitud del trazado, no el índice de muestra", () => {
    const samples = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 12, z: 0 },
    ]
    expect(pathLength(samples)).toBe(12)
    expect(pointAlong(samples, 50)).toEqual({ x: 6, z: 0 })
    expect(pointAlong(samples, 100)).toEqual({ x: 12, z: 0 })
    expect(pointAlong(samples, 0)).toEqual({ x: 0, z: 0 })
  })

  it("el zoom acota el encuadre y volver a 1× recentra el conjunto", () => {
    const b = { minX: 0, maxX: 100, minZ: 0, maxZ: 50 }
    expect(viewBox(b, FIT, 0)).toBe("0 0 100 50")
    const near = zoomIn(FIT)
    expect(viewBox(b, near, 0)).toBe("16.67 8.33 66.67 33.33")
    expect(zoomOut(near)).toEqual({ zoom: 1, centre: null })
  })
})
