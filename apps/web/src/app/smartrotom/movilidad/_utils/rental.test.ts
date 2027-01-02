import { describe, expect, it } from "vitest"
import type { Frame } from "@/app/smartrotom/trabajos/_components/model"
import { liveContract, minutesLeft, rentalActions, rentalPoints } from "./rental"
import { siteName } from "@/app/smartrotom/trabajos/_utils/sites"

const price = { model: "vespiquen", version: 1, fee: 80, deposit: 100, extension: 20, maximum: 100, fuel: 3000 }
const contract = { id: "c", price, location: "hanakko", state: "ACTIVE", until: 2000, arrival: 0, extending: false, claimUntil: 0 }
const station = (id: string, x: number, model = "vespiquen") => ({ id, model, coords: [x, 64, 0, 0, 0, 0, 0] })

describe("rentalActions", () => {
  it("offers the extension only in the last five minutes, with its price", () => {
    const moves = (now: number) => rentalActions({ contract, now }).map((a) => a.move)
    expect(moves(1000)).not.toContain("extend")
    expect(moves(1700)).toContain("extend")
    expect(rentalActions({ contract, now: 1700 }).find((a) => a.move === "extend")?.amount).toBe(20)
  })

  it("signs only an offer that is still open, for the fee and the deposit", () => {
    const frame: Frame = { offer: { id: "o", price, bay: "hanakko", capacity: {}, expires: 90 }, balance: 500, now: 10 }
    expect(rentalActions(frame).find((a) => a.move === "sign")).toEqual({ cmd: "rent:sign:o", move: "sign", amount: 180 })
    expect(rentalActions({ ...frame, now: 90 }).some((a) => a.move === "sign")).toBe(false)
  })
})

it("forgets a rental that is over", () => {
  expect(liveContract({ contract })).toBe(contract)
  expect(liveContract({ contract: { ...contract, state: "DONE" } })).toBeNull()
  expect(liveContract(null)).toBeNull()
})

it("lists the points of one model, nearest first, and says which have room only when it is known", () => {
  const frame: Frame = { stations: [station("villa_hop", 900), station("hanakko", 100), station("muelle", 0, "wailord")] }
  expect(rentalPoints(frame, "vespiquen", { x: 0, z: 0 }).map((p) => [p.name, p.distance, p.room])).toEqual([["Hanakko", 100, null], ["Villa Hop", 900, null]])
  const offer = { id: "o", price, bay: "hanakko", capacity: { hanakko: "disponible", villa_hop: "reservada" }, expires: 90 }
  expect(rentalPoints({ ...frame, offer }, "vespiquen", null).map((p) => p.room)).toEqual(["taken", "free"])
})

it("counts minutes and names points as the player reads them", () => {
  expect([minutesLeft(100, 100), minutesLeft(110, 100), minutesLeft(1180, 100)]).toEqual([0, 1, 18])
  expect(siteName("puerto-wingull/a")).toBe("Puerto Wingull A")
})
