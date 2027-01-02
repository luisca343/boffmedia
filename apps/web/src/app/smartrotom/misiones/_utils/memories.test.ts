import { expect, it } from "vitest"
import { readPosters } from "./memories"

it("distinguishes no collection from an empty collection", () => {
  for (const bad of [null, undefined, {}, [null], [{id:"x"}]]) expect(readPosters(bad)).toBeNull()
  expect(readPosters([])).toEqual([])
})

it("keeps poster order and discards private fields", () => {
  const a = {id:"a", titulo:"A"}
  const b = {id:"b", titulo:"B"}
  expect(readPosters([{...b, choice:"secret"}, a])).toEqual([b,a])
  expect(readPosters([a,a])).toBeNull()
})
