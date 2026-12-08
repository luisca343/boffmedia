import { describe, expect, it } from "vitest"
import { isLiveRoom, liveRoomPath, placeOver, scaleBox } from "./dockGeometry"

const bounds = { left: 0, top: 100, width: 800, height: 400 }

describe("placeOver", () => {
  it("leaves a slot inside the bounds uncut", () => {
    const p = placeOver({ left: 20, top: 120, width: 400, height: 225 }, bounds)
    expect(p.clip).toBe("none")
    expect(p.hidden).toBe(false)
    expect(p.box).toEqual({ left: 20, top: 120, width: 400, height: 225 })
  })

  it("cuts the part scrolled under the bar", () => {
    const p = placeOver({ left: 20, top: 60, width: 400, height: 225 }, bounds)
    expect(p.clip).toBe("inset(40px 0px 0px 0px)")
    expect(p.hidden).toBe(false)
  })

  it("cuts the part below the scroller", () => {
    const p = placeOver({ left: 20, top: 400, width: 400, height: 225 }, bounds)
    expect(p.clip).toBe("inset(0px 0px 125px 0px)")
  })

  it("hides a slot scrolled fully away", () => {
    expect(placeOver({ left: 20, top: 10, width: 400, height: 50 }, bounds).hidden).toBe(true)
    expect(placeOver({ left: 20, top: 520, width: 400, height: 50 }, bounds).hidden).toBe(true)
  })
})

describe("isLiveRoom", () => {
  it("matches the channel's room only", () => {
    expect(liveRoomPath("Pikachu")).toBe("/smartrotom/mewtwitch/stream/pikachu")
    expect(isLiveRoom("/smartrotom/mewtwitch/stream/pikachu", "Pikachu")).toBe(true)
    expect(isLiveRoom("/smartrotom/mewtwitch/stream/pikachu/", "pikachu")).toBe(true)
    expect(isLiveRoom("/smartrotom/mewtwitch/stream/raichu", "pikachu")).toBe(false)
    expect(isLiveRoom("/smartrotom/mewtwitch/search", "pikachu")).toBe(false)
    expect(isLiveRoom(null, "pikachu")).toBe(false)
  })
})

describe("scaleBox", () => {
  it("returns screen px as the zoomed host's own px", () => {
    expect(scaleBox({ left: 543.5, top: 279.5, width: 6379, height: 3588 }, 2)).toEqual({
      left: 271.75,
      top: 139.75,
      width: 3189.5,
      height: 1794,
    })
  })

  it("leaves the rect alone at zoom 1", () => {
    const b = { left: 1, top: 2, width: 3, height: 4 }
    expect(scaleBox(b, 1)).toBe(b)
  })
})
