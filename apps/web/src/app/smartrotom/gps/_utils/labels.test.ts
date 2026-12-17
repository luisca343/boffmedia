import { describe, expect, it } from "vitest"
import { labelBox, placeLabels } from "./labels"

describe("placeLabels", () => {
  it("moves a name that would print over its neighbour", () => {
    // «Paso Norte» and «Puente» 40 px apart on the same row, as on the Dev network.
    const placed = placeLabels(
      [
        { x: 100, y: 100, label: "Paso Norte" },
        { x: 140, y: 100, label: "Puente" },
      ],
      [],
    )
    expect(placed[0]).toEqual({ x: 112, y: 88, anchor: "start" })
    expect(placed[1]).not.toBeNull()
    expect(placed[1]).not.toEqual({ x: 152, y: 88, anchor: "start" })
  })

  it("keeps clear of the player's label", () => {
    const you = labelBox("Tú", 220, 206)
    const placed = placeLabels([{ x: 200, y: 210, label: "Sierra" }], [you])
    const spot = placed[0]
    expect(spot).not.toBeNull()
    const box = labelBox("Sierra", spot!.x, spot!.y, spot!.anchor)
    const apart = box.x >= you.x + you.width || you.x >= box.x + box.width || box.y >= you.y + you.height || you.y >= box.y + box.height
    expect(apart).toBe(true)
  })

  it("drops a name with no free spot and skips unnamed nodes", () => {
    const wall = { x: -1000, y: -1000, width: 3000, height: 3000 }
    expect(placeLabels([{ x: 10, y: 10, label: "Villa" }], [wall])).toEqual([null])
    expect(placeLabels([{ x: 10, y: 10, label: "" }], [])).toEqual([null])
  })
})
