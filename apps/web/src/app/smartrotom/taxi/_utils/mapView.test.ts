import { describe, expect, it } from "vitest"
import {
  MAX_ZOOM,
  MIN_ZOOM,
  frame,
  gridCell,
  pan,
  placeMap,
  placePins,
  project,
  regionLabel,
  reachLabel,
  ringRadii,
  ringStep,
  scaleBar,
  zoomAt,
  zoomBy,
  type Size,
} from "./mapView"

const size: Size = { w: 740, h: 560 }

describe("frame", () => {
  it("fits every point inside the element", () => {
    const pts = [
      { x: -2000, z: -1500 },
      { x: 3000, z: 1200 },
    ]
    const v = frame(pts, size, 200, 120)
    for (const p of pts) {
      const o = project(p, v)
      expect(Math.abs(o.ox)).toBeLessThanOrEqual(size.w / 2)
      expect(Math.abs(o.oy)).toBeLessThanOrEqual(size.h / 2)
    }
  })

  it("clamps the zoom", () => {
    expect(frame([{ x: 0, z: 0 }], size, 0, 0).s).toBe(MAX_ZOOM)
    expect(frame([{ x: 0, z: 0 }, { x: 90000, z: 90000 }], size, 0, 0).s).toBe(MIN_ZOOM)
  })
})

describe("zoom and pan", () => {
  it("zooms by a factor about the centre, clamped", () => {
    const v = { cx: 10, cz: 20, s: 0.1 }
    expect(zoomBy(v, 1.3).s).toBeCloseTo(0.13)
    expect(zoomBy(v, 100).s).toBe(MAX_ZOOM)
    expect(zoomBy(v, 0.0001).s).toBe(MIN_ZOOM)
    expect(zoomBy(v, 2).cx).toBe(10)
  })

  it("keeps the world point under the pointer where it is while zooming", () => {
    const v = { cx: 100, cz: -50, s: 0.1 }
    const pointer = { ox: 120, oy: -40 }
    const before = { x: v.cx + pointer.ox / v.s, z: v.cz + pointer.oy / v.s }
    const w = zoomAt(v, 1.15, pointer)
    const after = { x: w.cx + pointer.ox / w.s, z: w.cz + pointer.oy / w.s }
    expect(after.x).toBeCloseTo(before.x)
    expect(after.z).toBeCloseTo(before.z)
  })

  it("moves the centre against a drag, undoing the CSS scale", () => {
    const v = { cx: 0, cz: 0, s: 0.1 }
    expect(pan(v, 50, 0, 1).cx).toBeCloseTo(-500)
    expect(pan(v, 50, 0, 1.25).cx).toBeCloseTo(-400)
  })
})

describe("rings, scale and grid", () => {
  it("picks a ring step at least 64 px apart", () => {
    for (const s of [0.03, 0.05, 0.1, 0.2, 0.55]) {
      const step = ringStep(s)
      expect(step === 4000 || step * s >= 64).toBe(true)
    }
    expect(ringStep(0.2)).toBe(500)
    expect(ringStep(0.07)).toBe(1000)
  })

  it("only draws rings that are on screen, at most eight", () => {
    const radii = ringRadii(0.1, size)
    expect(radii.length).toBeLessThanOrEqual(8)
    expect(radii.length).toBeGreaterThan(0)
    for (const r of radii) expect(r * 0.1).toBeLessThanOrEqual(Math.hypot(size.w, size.h))
  })

  it("draws a scale bar of at least 56 px", () => {
    for (const s of [0.03, 0.08, 0.3]) {
      const bar = scaleBar(s)
      expect(bar.blocks === 8000 || bar.px >= 56).toBe(true)
    }
  })

  it("anchors the grid to world coordinates", () => {
    const g = gridCell({ cx: 0, cz: 0, s: 0.1 }, size)
    expect(g.cell).toBeCloseTo(250 * 0.1)
    expect(g.x).toBeGreaterThanOrEqual(0)
    expect(g.x).toBeLessThan(g.cell)
  })

  it("finds a place for the reach label that is on screen", () => {
    const v = { cx: 0, cz: 0, s: 0.1 }
    const at = reachLabel({ x: 0, z: 0 }, 1200, v, size, [])
    expect(at).not.toBeNull()
    expect(Math.abs(at!.ox)).toBeLessThanOrEqual(size.w / 2)
  })
})

describe("placePins", () => {
  const v = { cx: 0, cz: 0, s: 0.05 }

  it("leaves on-screen stops where they are", () => {
    const [p] = placePins([{ id: "a", x: 400, z: 200 }], v, size, { ox: 9999, oy: 9999 })
    expect(p.off).toBe(false)
    expect(p.ox).toBeCloseTo(20)
    expect(p.oy).toBeCloseTo(10)
  })

  it("pins off-screen stops to the edge, arrow pointing at them", () => {
    const [p] = placePins([{ id: "far", x: 90000, z: 0 }], v, size, { ox: 9999, oy: 9999 })
    expect(p.off).toBe(true)
    expect(p.deg).toBe(90)
    expect(p.ox).toBeGreaterThan(0)
    expect(Math.abs(p.ox)).toBeLessThanOrEqual(size.w / 2)
  })

  it("never lets two edge arrows overlap", () => {
    const crowd = Array.from({ length: 8 }, (_, i) => ({ id: `s${i}`, x: 80000 + i * 30, z: -3000 + i * 40 }))
    const placed = placePins(crowd, v, size, { ox: 0, oy: 0 })
    expect(placed.every((p) => p.off)).toBe(true)
    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        const apartX = Math.abs(placed[i].ox - placed[j].ox)
        const apartY = Math.abs(placed[i].oy - placed[j].oy)
        expect(apartX >= 26 || apartY >= 10).toBe(true)
      }
    }
  })
})

describe("placeMap labels", () => {
  const v = { cx: 0, cz: 0, s: 0.2 }
  const plate = (p: { ox: number; oy: number }) => ({ x0: p.ox - 23, x1: p.ox + 23, y0: p.oy - 12, y1: p.oy + 12 })
  const hits = (a: { x0: number; x1: number; y0: number; y1: number }, b: { x0: number; x1: number; y0: number; y1: number }) =>
    a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

  it("never lets a name label cover another stop's code", () => {
    // Three stops on one line, 40 px apart: a label opening right would sit on the next code.
    const stops = [
      { id: "a", x: 0, z: 0, name: "Puerto Wingull" },
      { id: "b", x: 200, z: 0, name: "Mercado Bidkea" },
      { id: "c", x: 400, z: 0, name: "Faro Este" },
    ]
    const { pins } = placeMap(stops, v, size, { ox: 9999, oy: 9999 })
    const labelled = pins.filter((p) => p.side)
    for (const p of labelled) {
      const w = Math.ceil((stops.find((s) => s.id === p.id)!.name!.length) * 7.5) + 16
      const box =
        p.side === "right"
          ? { x0: p.ox + 29, x1: p.ox + 29 + w, y0: p.oy - 11, y1: p.oy + 11 }
          : { x0: p.ox - 29 - w, x1: p.ox - 29, y0: p.oy - 11, y1: p.oy + 11 }
      for (const q of pins.filter((o) => o.id !== p.id)) expect(hits(box, plate(q))).toBe(false)
    }
  })

  it("leaves a name out when neither side is clear", () => {
    // Codes 8 px either side of the selected stop's name, so both sides of its label are taken.
    const stops = [
      { id: "x", x: 0, z: 0, name: "Cumbre" },
      { id: "l", x: -195, z: 0 },
      { id: "r", x: 195, z: 0 },
    ]
    const { pins } = placeMap(stops, v, size, { ox: 9999, oy: 9999 }, "x")
    expect(pins.find((p) => p.id === "x")!.side).toBe(null)
    expect(pins.find((p) => p.id === "r")!.side).not.toBe(null)
  })

  it("lifts the scale bar a row when a pin sits in its corner", () => {
    const corner = { id: "c", x: (-size.w / 2 + 40) / v.s, z: (size.h / 2 - 30) / v.s }
    expect(placeMap([corner], v, size, { ox: 9999, oy: 9999 }).scaleRow).toBeGreaterThan(0)
    expect(placeMap([{ id: "m", x: 0, z: 0 }], v, size, { ox: 9999, oy: 9999 }).scaleRow).toBe(0)
  })

  it("drops a region label under a stop's code", () => {
    const pts = [{ x: -100, z: -100 }, { x: 100, z: -100 }, { x: 100, z: 0 }, { x: -100, z: 0 }]
    const free = regionLabel(pts, v, size, [], "Ciudad Teras")
    expect(free).not.toBe(null)
    expect(regionLabel(pts, v, size, [free!], "Ciudad Teras")).toBe(null)
  })
})
