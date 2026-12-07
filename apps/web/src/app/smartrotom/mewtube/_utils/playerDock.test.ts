import { describe, expect, it } from "vitest"
import { DOCK_INITIAL, clipInsets, dockReducer, type DockState, type PlayerItem } from "./playerDock"

const a: PlayerItem = { id: "aaaaaaaaaaa", title: "A", channel: "Canal" }
const b: PlayerItem = { id: "bbbbbbbbbbb", title: "B", channel: "Canal" }

describe("dockReducer", () => {
  it("opens a slot for the first video", () => {
    expect(dockReducer(DOCK_INITIAL, { type: "slot", item: a })).toEqual({ item: a, mode: "slot" })
  })

  it("docks when the slot goes away while playing (B-47)", () => {
    const s = dockReducer({ item: a, mode: "slot" }, { type: "slotLost", playing: true, id: a.id })
    expect(s).toEqual({ item: a, mode: "docked" })
  })

  it("closes when the slot goes away paused or unstarted", () => {
    expect(dockReducer({ item: a, mode: "slot" }, { type: "slotLost", playing: false, id: a.id })).toEqual(DOCK_INITIAL)
  })

  it("re-attaches the same video from the dock without replacing the item", () => {
    const docked: DockState = { item: a, mode: "docked" }
    const s = dockReducer(docked, { type: "slot", item: { ...a } })
    expect(s.mode).toBe("slot")
    expect(s.item).toBe(a)
  })

  it("replaces the item when another video opens (B-48)", () => {
    expect(dockReducer({ item: a, mode: "docked" }, { type: "slot", item: b })).toEqual({ item: b, mode: "slot" })
  })

  it("a video change on the watch page docks then replaces in one batch", () => {
    let s: DockState = { item: a, mode: "slot" }
    s = dockReducer(s, { type: "slotLost", playing: true, id: a.id })
    s = dockReducer(s, { type: "slot", item: b })
    expect(s).toEqual({ item: b, mode: "slot" })
  })

  it("ignores a slotLost from a video that is no longer the item", () => {
    const s: DockState = { item: b, mode: "slot" }
    expect(dockReducer(s, { type: "slotLost", playing: true, id: a.id })).toBe(s)
  })

  it("docks on demand only from a slot, and closes from anywhere", () => {
    expect(dockReducer({ item: a, mode: "slot" }, { type: "dock" }).mode).toBe("docked")
    expect(dockReducer(DOCK_INITIAL, { type: "dock" })).toBe(DOCK_INITIAL)
    expect(dockReducer({ item: a, mode: "docked" }, { type: "expand" }).mode).toBe("slot")
    expect(dockReducer(DOCK_INITIAL, { type: "expand" })).toBe(DOCK_INITIAL)
    expect(dockReducer({ item: a, mode: "docked" }, { type: "close" })).toEqual(DOCK_INITIAL)
  })
})

describe("clipInsets", () => {
  const viewport = { left: 0, top: 48, right: 1000, bottom: 600 }
  it("is zero for a slot fully inside", () => {
    expect(clipInsets({ left: 100, top: 100, right: 500, bottom: 400 }, viewport)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
  })
  it("clips the part scrolled under the bar and below the window", () => {
    expect(clipInsets({ left: 100, top: 10, right: 500, bottom: 650 }, viewport)).toEqual({ top: 38, right: 0, bottom: 50, left: 0 })
  })
})
