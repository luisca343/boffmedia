import { describe, expect, it } from "vitest"
import { arrival, clock, jobActions, parkingSites, phaseOf, siteAction, splitBay, towStage, type ServiceBay, type ServiceJob } from "./service"

const job = (over: Partial<ServiceJob>): ServiceJob => ({ number: "7BF1", phase: "drive", tow: true, destination: "puerto/a", travel: true, physical: false, assisted: false, ...over })
const bay = (id: string, over: Partial<ServiceBay> = {}): ServiceBay => ({ id, x: 0, z: 0, blocks: 10, status: "free", nearby: false, parked: false, ...over })

describe("tow stages", () => {
  it("keeps the professional window separate from an assisted transfer", () => {
    const waiting = job({ phase: "dispatch", stage: "aviso", waitSeconds: 30 })
    expect(towStage(waiting)).toBeNull()
    expect(jobActions(waiting)).toEqual(["cancel"])
    expect(jobActions(job({ phase: "offer", stage: "offer", reason: "Despeja el contorno" }))).toEqual(["accept", "cancel"])
  })
  it("walks the four stages", () => {
    const at = (phase: string, physical = true) => towStage(job({ phase, physical }))
    expect([at("drive", false), at("izar"), at("boarding"), at("return"), at("soltar")]).toEqual([0, 1, 1, 2, 3])
  })
  it("shows none while there is a question, a problem or an assisted move", () => {
    expect(towStage(job({ phase: "quote" }))).toBeNull()
    expect(towStage(job({ phase: "paused" }))).toBeNull()
    expect(towStage(job({ assisted: true }))).toBeNull()
    expect(towStage(job({ tow: false }))).toBeNull()
  })
  it("counts down only while the truck is on the road", () => {
    const at = (over: Partial<ServiceJob>) => arrival(job({ eta: 74, ...over }))
    expect([at({}), at({ phase: "return" }), at({ phase: "paused" }), at({ phase: "review" }), at({ stopped: true }), arrival(job({}))]).toEqual([74, 74, null, null, null, null])
  })
  it("does not pretend to know a phase from a newer server", () => {
    expect(phaseOf(job({ phase: "teleport" }))).toBeNull()
  })
})

describe("jobActions", () => {
  it("offers what the server accepts in each phase", () => {
    expect(jobActions(job({ phase: "quote" }))).toEqual(["confirm", "cancel"])
    expect(jobActions(job({ phase: "boarding", physical: true }))).toEqual(["board", "stay"])
    expect(jobActions(job({ phase: "desplegar", physical: true }))).toEqual(["cancel"])
    expect(jobActions(job({ phase: "izar", physical: true }))).toEqual([])
    expect(jobActions(job({ phase: "paused", physical: true, alternative: "sur/b" }))).toEqual(["accept", "retry"])
    expect(jobActions(job({ phase: "review" }))).toEqual(["retry"])
  })
})

describe("parking", () => {
  it("reads a bay id as a place", () => {
    expect(splitBay("puerto_norte/a")).toEqual({ site: "puerto_norte", name: "Puerto norte", bay: "A" })
    expect(splitBay("centro").bay).toBe("")
  })
  it("groups by car park, nearest first, and does not count the player's own bay as free", () => {
    const sites = parkingSites([bay("centro/a", { blocks: 164 }), bay("puerto/a", { blocks: 28, parked: true, nearby: true }), bay("puerto/b", { blocks: 30, status: "held" }), bay("centro/b", { blocks: 160 })])
    expect(sites.map((s) => [s.site, s.blocks, s.free, s.bays.length])).toEqual([["puerto", 28, 0, 2], ["centro", 160, 2, 2]])
  })
  it("stores only a parked vehicle and takes out only at a desk with room", () => {
    const [here] = parkingSites([bay("p/a", { nearby: true, parked: true })])
    const [free] = parkingSites([bay("p/a", { nearby: true })])
    const [far] = parkingSites([bay("p/a")])
    expect([siteAction(here, "WORLD"), siteAction(free, "WORLD"), siteAction(free, "STORED"), siteAction(far, "STORED"), siteAction(here, "STORED")]).toEqual(["store", null, "release", null, null])
  })
})

it("writes a countdown as m:ss", () => {
  expect([clock(74), clock(9), clock(-3)]).toEqual(["1:14", "0:09", "0:00"])
})
