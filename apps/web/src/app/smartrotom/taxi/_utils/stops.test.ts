import { describe, expect, it } from "vitest"
import type { TaxiStop } from "@boffmedia/shared"
import type { TaxiConfig } from "../_types"
import { bearing, compassKey, placeName } from "./geo"
import { FILTER_ALL, FILTER_REACH, enrichStops, filterStops, regionCounts, stopCodes, stopName } from "./stops"

const cfg: TaxiConfig = {
  minimumFare: 100,
  pricePerBlock: 0.5,
  serviceAccountId: 9,
  tripConceptPrefix: "Taxi a ",
  bonotaxiEvery: 10,
  bonotaxiCap: 1500,
}
const stop = (id: string, x: number, z: number) => ({ id, x, z }) as TaxiStop

const WORLD = [
  stop("spawn", 0, 0),
  stop("mercado_bidkea", 640, 220),
  stop("pueblo_kinoko", -1820, -940),
  stop("puerto_wingull", 2240, -1310),
  stop("pueblo_kinoko_norte", -1700, -1400),
  stop("cumbre_helada", -420, -3260),
]

describe("stopName", () => {
  it("capitalises words and keeps connectors lowercase after the first", () => {
    expect(stopName("mercado_bidkea")).toBe("Mercado Bidkea")
    expect(stopName("valle-de-la-luna")).toBe("Valle de la Luna")
    expect(stopName("la_liga")).toBe("La Liga")
    expect(placeName("pueblo_kinoko")).toBe("Pueblo Kinoko")
  })
})

describe("stopCodes", () => {
  it("is deterministic whatever order the ids come in", () => {
    const ids = WORLD.map((s) => s.id)
    const shuffled = [...ids].reverse()
    expect(stopCodes(shuffled)).toEqual(stopCodes(ids))
  })

  it("gives every stop a unique code", () => {
    const codes = Object.values(stopCodes(WORLD.map((s) => s.id)))
    expect(new Set(codes).size).toBe(codes.length)
  })

  it("skips generic words and falls back when a code is taken", () => {
    const codes = stopCodes(["pueblo_kinoko", "pueblo_kinoko_norte", "mercado_bidkea"])
    expect(codes.mercado_bidkea).toBe("BID")
    // The first stop takes KIN; the second cannot, so it moves on to its later words.
    expect(new Set([codes.pueblo_kinoko, codes.pueblo_kinoko_norte]).size).toBe(2)
    expect(codes.pueblo_kinoko).toBe("KIN")
  })

  it("still yields a unique code when every candidate is taken", () => {
    const ids = ["aa", "aab", "aac", "aad"]
    const codes = Object.values(stopCodes(ids))
    expect(new Set(codes).size).toBe(ids.length)
    for (const c of codes) expect(c.length).toBeGreaterThanOrEqual(2)
  })
})

describe("bearing and compass", () => {
  it("measures clockwise from north, with north at -Z", () => {
    expect(Math.round(bearing(0, 0, 0, -100))).toBe(0)
    expect(Math.round(bearing(0, 0, 100, 0))).toBe(90)
    expect(Math.round(bearing(0, 0, 0, 100))).toBe(180)
    expect(Math.round(bearing(0, 0, -100, 0))).toBe(270)
  })

  it("names the eight points", () => {
    expect(compassKey(0)).toBe("n")
    expect(compassKey(44)).toBe("ne")
    expect(compassKey(90)).toBe("e")
    expect(compassKey(225)).toBe("so")
    expect(compassKey(359)).toBe("n")
  })
})

describe("enrichStops", () => {
  const regionOf = { mercado_bidkea: "Ciudad Teras", spawn: "Ciudad Teras", pueblo_kinoko: "Pueblo Kinoko" }

  it("prices and orients every stop against the origin", () => {
    const out = enrichStops(WORLD, { x: 0, z: 0 }, regionOf, cfg, 5000)
    const bid = out.find((s) => s.id === "mercado_bidkea")!
    expect(bid.dist).toBe(Math.round(Math.hypot(640, 220)))
    expect(bid.price).toBe(Math.ceil(100 + bid.dist! * 0.5))
    expect(bid.compass).toBe("e")
    expect(bid.region).toBe("Ciudad Teras")
  })

  it("marks the stop you stand on as here, with no shortfall", () => {
    const here = enrichStops(WORLD, { x: 3, z: 2 }, regionOf, cfg, 0).find((s) => s.id === "spawn")!
    expect(here.here).toBe(true)
    expect(here.unaffordable).toBe(false)
  })

  it("flags the stops the balance cannot cover", () => {
    const out = enrichStops(WORLD, { x: 0, z: 0 }, regionOf, cfg, 1000)
    expect(out.find((s) => s.id === "cumbre_helada")!.unaffordable).toBe(true)
    expect(out.find((s) => s.id === "mercado_bidkea")!.unaffordable).toBe(false)
  })

  it("never prices anything without an origin", () => {
    for (const s of enrichStops(WORLD, null, regionOf, cfg, 5000)) {
      expect(s.dist).toBeUndefined()
      expect(s.price).toBeUndefined()
      expect(s.unaffordable).toBe(false)
      expect(s.name).toBeTruthy()
      expect(s.code).toBeTruthy()
    }
  })
})

describe("filterStops and regionCounts", () => {
  const stops = enrichStops(
    WORLD,
    { x: 0, z: 0 },
    { spawn: "Ciudad Teras", mercado_bidkea: "Ciudad Teras", pueblo_kinoko: "Pueblo Kinoko" },
    cfg,
    1500,
  )

  it("sorts nearest first, farthest first, or by name", () => {
    const ids = (sort: "near" | "far" | "az") => filterStops({ stops, query: "", filter: FILTER_ALL, sort }).map((s) => s.id)
    expect(ids("near")[0]).toBe("spawn")
    expect(ids("far")[0]).toBe("cumbre_helada")
    expect(ids("az")[0]).toBe("cumbre_helada") // Cumbre Helada < Mercado < Pueblo…
  })

  it("searches name, id, region and code", () => {
    const by = (query: string) => filterStops({ stops, query, filter: FILTER_ALL, sort: "az" }).map((s) => s.id)
    expect(by("bidkea")).toEqual(["mercado_bidkea"])
    expect(by("CIUDAD")).toEqual(["mercado_bidkea", "spawn"])
    expect(by("KIN")).toContain("pueblo_kinoko")
    expect(by("no existe")).toEqual([])
  })

  it("filters by reach and by region", () => {
    const reach = filterStops({ stops, query: "", filter: FILTER_REACH, sort: "near" })
    expect(reach.every((s) => !s.unaffordable)).toBe(true)
    expect(reach.length).toBeLessThan(stops.length)
    const region = filterStops({ stops, query: "", filter: "Pueblo Kinoko", sort: "near" })
    expect(region.map((s) => s.id)).toEqual(["pueblo_kinoko"])
  })

  it("counts stops per region, sorted by name", () => {
    expect(regionCounts(stops)).toEqual([
      ["Ciudad Teras", 2],
      ["Pueblo Kinoko", 1],
    ])
  })
})
