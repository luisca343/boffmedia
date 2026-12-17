import { describe, expect, it } from "vitest"
import { blocksBetween, fitTransform, pathPoints, pathToPoints, safeArea, toScreen } from "./projection"
import { formatDuration, travelSeconds } from "./format"

const box = { x: 0, y: 0, width: 400, height: 300 }

describe("GPS projection", () => {
  it("pairs a flattened path and ignores a dangling value", () => {
    expect(pathPoints([0, 1, 2, 3, 9])).toEqual([
      { x: 0, z: 1 },
      { x: 2, z: 3 },
    ])
  })

  it("uses one scale on both axes and keeps the shape", () => {
    const points = [
      { x: 0, z: 0 },
      { x: 100, z: 0 },
      { x: 100, z: 50 },
    ]
    const t = fitTransform(points, box, 0)
    expect(t.scale).toBeCloseTo(4)
    const a = toScreen({ x: 0, z: 0 }, t)
    const b = toScreen({ x: 100, z: 50 }, t)
    expect(b.x - a.x).toBeCloseTo(400)
    expect(b.y - a.y).toBeCloseTo(200)
  })

  it("keeps the whole route inside the safe area that overlays leave free", () => {
    const safe = safeArea({ width: 960, height: 540 }, { top: 24, right: 24, bottom: 150, left: 420 })
    const t = fitTransform([{ x: -50, z: -50 }, { x: 50, z: 50 }], safe)
    for (const p of [toScreen({ x: -50, z: -50 }, t), toScreen({ x: 50, z: 50 }, t)]) {
      expect(p.x).toBeGreaterThanOrEqual(safe.x)
      expect(p.x).toBeLessThanOrEqual(safe.x + safe.width)
      expect(p.y).toBeGreaterThanOrEqual(safe.y)
      expect(p.y).toBeLessThanOrEqual(safe.y + safe.height)
    }
  })

  it("draws an empty map centred without throwing", () => {
    const t = fitTransform([], box)
    expect(Number.isFinite(t.scale)).toBe(true)
    expect(pathToPoints([], t)).toBe("")
  })

  it("measures straight-line blocks and travel time", () => {
    expect(blocksBetween({ x: 0, z: 0 }, { x: 30, z: 40 })).toBe(50)
    expect(travelSeconds(100, 36)).toBe(10)
    expect(formatDuration(65)).toBe("1:05")
    expect(formatDuration(3725)).toBe("1:02:05")
  })
})
