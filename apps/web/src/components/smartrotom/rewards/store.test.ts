import { expect, it } from "vitest"
import { occupied, splitStore, storeInstalled } from "./store"
const card = { id: 5, url: "test", name: "Test", clave: "test", es: "Ensayo", en: "Test" }
const app = { ...card, installed: 1, slot: 0, essential: false, occupiedSlots: [0, 1, 1, 3, 999] }
it("counts hidden reservations without describing any hidden app", () => {
  expect([...occupied([app])]).toEqual([0, 1, 3])
  expect(occupied([{ ...app, occupiedSlots: Array.from({ length: 48 }, (_, i) => i) }]).size).toBe(48)
})
it("does not grant a route on a name match", () => {
  const store = { ...app, name: "Rotom Store" }
  expect(storeInstalled([store])).toBe(false)
  expect(storeInstalled([{ ...store, clave: "rotomstore", url: "rotomstore" }])).toBe(true)
  expect(storeInstalled([{ ...store, clave: "rotomstore", url: "rotomstore", installed: 0 }])).toBe(false)
})
it("shows each owned app exactly once and only keeps a new install up top for this visit", () => {
  expect(splitStore([], [card], new Set()).downloads[0].app.installed).toBe(0)
  expect(splitStore([app], [card], new Set([5])).owned).toEqual([])
  expect(splitStore([app], [card], new Set([5])).downloads[0].app.installed).toBe(1)
  expect(splitStore([app], [card], new Set()).owned).toEqual([app])
  expect(splitStore([app], [card], new Set()).downloads).toEqual([])
  expect(splitStore([app], [], new Set([5])).owned).toEqual([app])
})
