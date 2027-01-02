import { expect, it } from "vitest"
import { commission, readPrice } from "./market"

it("takes only whole prices above zero", () => {
  expect([" 17800 ", "1"].map(readPrice)).toEqual([17800, 1])
  expect(["", "0", "0800", "-5", "12.5", "1e3", "9007199254740993"].map(readPrice)).toEqual(Array(7).fill(null))
})

it("rounds the commission down", () => {
  expect([commission(19), commission(20), commission(17800)]).toEqual([0, 1, 890])
})
