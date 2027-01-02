import { expect, it } from "vitest"
import { placeHref, readPlace, SHOPS, type Place } from "./place"

const read = (href: string) => readPlace(new URLSearchParams(href.split("?")[1]))

it("reads back every address it writes", () => {
  const places: Place[] = [{ section: "go" }, { section: "go", job: true }, { section: "vehicles", records: false }, { section: "vehicles", records: true }, ...SHOPS.map((shop): Place => ({ section: "get", shop }))]
  for (const place of places) expect(read(placeHref(place))).toEqual(place)
})

it("opens the front page or the first shop when the address makes no sense", () => {
  expect(read("?seccion=taxi")).toEqual({ section: "go" })
  expect(read("?seccion=conseguir&ver=nada")).toEqual({ section: "get", shop: "dealer" })
})
