import { describe, expect, it } from "vitest"
import { ARM_IDLE, ARM_WINDOW_MS, DOUBLE_PRESS_MS, armReducer, type ArmState } from "./arm"

const press = (s: ArmState, now: number, viaKeyboard = false) => armReducer(s, { type: "press", viaKeyboard, now })

describe("armReducer", () => {
  it("the first press arms and does not pay", () => {
    const s = press(ARM_IDLE, 1000)
    expect(s.armed).toBe(true)
    expect(s.fire).toBe(false)
    expect(s.armedAt).toBe(1000)
  })

  it("the second press pays and disarms", () => {
    const s = press(press(ARM_IDLE, 1000), 1000 + DOUBLE_PRESS_MS)
    expect(s.fire).toBe(true)
    expect(s.armed).toBe(false)
  })

  it("ignores a second press inside 450 ms (a double click is one intention)", () => {
    const armed = press(ARM_IDLE, 1000)
    const again = press(armed, 1000 + DOUBLE_PRESS_MS - 1)
    expect(again.fire).toBe(false)
    expect(again.armed).toBe(true)
  })

  it("a pointer arm lapses on timeout, a keyboard arm does not", () => {
    expect(ARM_WINDOW_MS).toBe(4000)
    expect(armReducer(press(ARM_IDLE, 0), { type: "timeout" }).armed).toBe(false)
    expect(armReducer(press(ARM_IDLE, 0, true), { type: "timeout" }).armed).toBe(true)
  })

  it("a keyboard arm lapses when focus leaves, a pointer arm does not", () => {
    expect(armReducer(press(ARM_IDLE, 0, true), { type: "blur" }).armed).toBe(false)
    expect(armReducer(press(ARM_IDLE, 0), { type: "blur" }).armed).toBe(true)
  })

  it("remembers how it was armed", () => {
    expect(press(ARM_IDLE, 0, true).viaKeyboard).toBe(true)
    expect(press(ARM_IDLE, 0, false).viaKeyboard).toBe(false)
  })

  it("reset returns to idle, and an idle blur or timeout changes nothing", () => {
    expect(armReducer(press(ARM_IDLE, 0), { type: "reset" })).toEqual(ARM_IDLE)
    expect(armReducer(ARM_IDLE, { type: "blur" })).toEqual(ARM_IDLE)
    expect(armReducer(ARM_IDLE, { type: "timeout" })).toEqual(ARM_IDLE)
  })
})
