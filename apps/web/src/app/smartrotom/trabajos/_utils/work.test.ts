import { describe, expect, it } from "vitest"
import network from "@/app/smartrotom/gobierno/_utils/__fixtures__/red-ensayo.json"
import type { RoadView } from "@/services/mcef/mcefApi"
import type { Frame } from "../_components/model"
import { busLine, busRows, readBus } from "./bus"
import { contractJob, contractRows, pagesOf, readContract } from "./contract"
import { formOf, previewOf, type Draft } from "./draft"
import { freightJob, parcelJob, readLot } from "./job"
import { workRoute } from "./route"
import { publishedFor, siteName } from "./sites"

const ID = "0f8fad5b-d9cb-469f-a165-70867728950e"
const parcel = (step: string, ready = true) =>
  ({
    job: { id: ID, parcel: "abc", origin: "hanakko", destination: "sakura", step, last: "", bike: "", metres: 900, minutes: 4, gross: 120, pending: false, receipt: 0, paidTrip: "", ready, deadline: 1_800_000_000 },
    origin: [10, 64, 20, 0, 12, 64, 22],
    destination: [500, 64, 900, 0, 502, 64, 902],
    history: [],
    message: "",
  }) as unknown as Frame

describe("the parcel", () => {
  it("is not a job until somebody takes it, nor once it is over", () => {
    expect(parcelJob(parcel("OFFER"))).toBeNull()
    expect(parcelJob(parcel("RETURNED"))).toBeNull()
    expect(parcelJob({ message: "Servicio cerrado" } as Frame)).toBeNull()
  })

  it("goes first to the depot, with its deadline", () => {
    expect(parcelJob(parcel("PICKUP"))).toMatchObject({ stage: 0, next: { site: "hanakko", at: { x: 10, z: 20 } }, until: 1_800_000_000, waiting: false })
    expect(parcelJob(parcel("PICKUP"))?.moves.map((m) => m.move)).toEqual(expect.arrayContaining(["load", "cancel"]))
  })

  it("cannot be loaded before the bank answers", () => {
    const job = parcelJob(parcel("PICKUP", false))
    expect(job?.waiting).toBe(true)
    expect(job?.moves.some((m) => m.move === "load")).toBe(false)
  })

  it("then goes to its destination without a countdown, and ends with the bike", () => {
    expect(parcelJob(parcel("TRANSIT"))).toMatchObject({ stage: 1, next: { site: "sakura", at: { x: 500, z: 900 } }, until: null })
    expect(parcelJob(parcel("DELIVERED"))).toMatchObject({ stage: 2, next: { site: "sakura" }, returning: false })
  })

  it("goes back to the depot when it is not delivered", () => {
    expect(parcelJob(parcel("RETURNING"))).toMatchObject({ stage: 1, next: { site: "hanakko" }, returning: true })
    expect(parcelJob(parcel("DEPOSITED"))).toMatchObject({ stage: 2, next: { site: "hanakko" }, returning: true })
  })
})

describe("the cargo", () => {
  const load = (state: string) => ({ id: ID, version: 3, model: "elgyem", module: "elgyemcaja", origin: "puertoa", target: "akina", coords: [1, 2, 3], metres: 10, minutes: 2, slots: 2, gross: 500, lots: ["a1b2c3 · akina · 250 ₽ · A bordo"], state }) as unknown as Frame

  it("only counts while it is under way", () => {
    expect(freightJob(load("OFFER"))).toBeNull()
    expect(freightJob(load("CLOSED"))).toBeNull()
    expect(freightJob(load("WAIT"))).toMatchObject({ stage: 0, waiting: true, next: { site: "puertoa", at: null }, vehicle: "elgyem" })
    expect(freightJob(load("TRANSIT"))).toMatchObject({ stage: 1, next: { site: "akina", at: { x: 1, z: 3 } } })
  })

  it("reads its lots, and keeps whole the line it does not know", () => {
    expect(readLot("a1b2c3 · akina · 250 ₽ · A bordo")).toEqual({ seal: "a1b2c3", site: "akina", amount: 250, state: "A bordo" })
    expect(readLot("algo nuevo")).toMatchObject({ amount: null, state: "algo nuevo" })
  })
})

describe("the contracts", () => {
  const page = (lines: string[], actions: Record<string, string>) => ({ id: ID, version: 4, lines, actions, message: "" }) as unknown as Frame
  const body = ["hanakko → sakura · 900 m · 300 ₽", "elgyemcaja · 6 huecos · Taquilla pactada", "Oferta hasta 2027-01-03T10:00:00Z · Disponible", "Para 11111111-1111-1111-1111-111111111111"]

  it("lists them and knows where the other pages are", () => {
    const list = page(["Contratos disponibles y propios · 9"], { [`view:${ID}`]: "0f8fad · hanakko → sakura · 300 ₽", "list:0": "Anterior", "list:2": "Siguiente", new: "Nuevo" })
    expect(contractRows(list)).toEqual([expect.objectContaining({ id: ID, short: "0f8fad", from: "hanakko", to: "sakura", amount: 300 })])
    expect(pagesOf(list, 1)).toEqual({ previous: "list:0", next: "list:2" })
  })

  it("reads the terms and keeps the lines nobody here knows", () => {
    const c = readContract(page([...body, "Precinto 0f8fad5b", "L1 · 32 × Manzana (minecraft:apple) · 300 ₽ · Espera recepción", "Una línea nueva"], { [`confirm:${ID}:4:0`]: "L1 · Confirmar", [`dispute:${ID}:4:0`]: "L1 · Disputar" }))
    expect(c).toMatchObject({ from: "hanakko", to: "sakura", metres: 900, amount: 300, module: "elgyemcaja", locker: true, phase: "Disponible", carrying: false, other: ["Una línea nueva"] })
    expect(c?.lots).toEqual([expect.objectContaining({ index: 1, label: "32 × Manzana", amount: 300, state: "wait" })])
    expect(c?.lotMoves.map((m) => [m.move, m.lot, m.cmd])).toEqual([["confirm", 1, `private:confirm:${ID}:4:0`], ["dispute", 1, `private:dispute:${ID}:4:0`]])
  })

  it("is a job only for who carries it", () => {
    expect(contractJob(page(body, { [`accept:${ID}:4:0`]: "Aceptar" }))).toBeNull()
    expect(contractJob(page(body, { [`load:${ID}:4:0`]: "Cargar", [`quit:${ID}:4:0`]: "Dejar" }))).toMatchObject({ stage: 0, next: { site: "hanakko" }, vehicle: "elgyem" })
    expect(contractJob(page(body, { [`deliver:${ID}:4:0`]: "L1 · Entregar" }))).toMatchObject({ stage: 1, next: { site: "sakura" } })
  })
})

describe("the bus", () => {
  const head = ["P254 · Ponchu gratuito · cada hora", "Hanakko ↔ Cruce ↔ Sakura", "Vuelta vacía de esta hora · disponible", "Oficio de conductor"]

  it("reads its line and its buses", () => {
    const frame = { lines: head, actions: { [`view:${ID}`]: "Ponchu 1 · → Sakura", "view:b": "Ponchu 2 · Cabecera" } } as unknown as Frame
    expect(busLine(frame)).toEqual({ code: "P254", schedule: "cada hora", stops: ["Hanakko", "Cruce", "Sakura"] })
    expect(busRows(frame).map((r) => [r.name, r.state, r.to])).toEqual([["Ponchu 1", "moving", "Sakura"], ["Ponchu 2", "depot", ""]])
  })

  it("reads one bus with its legs", () => {
    const bus = readBus({ id: ID, lines: [...head, "Sentido Sakura · Próxima Cruce", "Puerta abierta · 4 viajeros · 1 de pie", "PARADA SOLICITADA", "Hanakko → Cruce · 400 m · neto 30 ₽", "Parada 5 64 -9 · gastos 0 ₽"], actions: { [`go:${ID}:2`]: "Salir" } } as unknown as Frame)
    expect(bus).toMatchObject({ towards: "Sakura", next: "Cruce", door: "open", aboard: 4, standing: 1, asked: true, legs: [{ from: "Hanakko", pay: 30, at: { x: 5, z: -9 } }], moves: [{ cmd: `bus:go:${ID}:2`, move: "go" }] })
  })
})

describe("the places", () => {
  it("writes them the way people say them", () => {
    expect(siteName("puerto-wingull/a")).toBe("Puerto Wingull A")
    expect(siteName("puertoa")).toBe("Puerto A")
    expect(siteName("puerto")).toBe("Puerto")
  })

  it("sends the GPS to the town of the same name, or to the one the depot stands in, and nowhere else", () => {
    const plan = { places: [{ name: "Sakura", x: 0, z: 0 }, { name: "Akina", x: 5000, z: 0 }] } as never
    expect(publishedFor(plan, "sakura", { x: 4999, z: 0 })?.name).toBe("Sakura")
    expect(publishedFor(plan, "almacen-norte", { x: 4900, z: 0 })?.name).toBe("Akina")
    expect(publishedFor(plan, "almacen-norte", { x: 2500, z: 0 })).toBeNull()
    expect(publishedFor(plan, "almacen-norte", null)).toBeNull()
  })
})

describe("a new contract", () => {
  const draft: Draft = { who: ID, from: "hanakko", to: "sakura", module: "elgyemcaja", lots: 2, amount: 150, minutes: 60, locker: true }

  it("offers only what the server lists", () => {
    expect(formOf({ lines: ["Módulos: elgyemcaja, elgyemfrigo", "hanakko · 10 64 20", "sakura · 500 64 900", "otra línea"] } as unknown as Frame)).toEqual({ modules: ["elgyemcaja", "elgyemfrigo"], sites: ["hanakko", "sakura"] })
    expect(formOf({ lines: ["Módulos: elgyemcaja", "hanakko · 10 64 20"] } as unknown as Frame)).toBeNull()
  })

  it("asks for its terms with one amount for each lot, and the recipient by number or by name", () => {
    expect(previewOf(draft)).toBe(`private:preview:${ID} hanakko sakura elgyemcaja 150,150 60 taquilla`)
    expect(previewOf({ ...draft, who: "Ana_7", lots: 1, locker: false })).toBe("private:preview:Ana_7 hanakko sakura elgyemcaja 150 60 manual")
  })

  it("asks nothing while something is missing or out of range", () => {
    for (const wrong of [{ who: "" }, { who: "a b" }, { to: "hanakko" }, { lots: 0 }, { lots: 10 }, { amount: 0 }, { minutes: 10_081 }, { amount: NaN }]) expect(previewOf({ ...draft, ...wrong })).toBeNull()
  })
})

describe("the way of a job", () => {
  const view = network.view as unknown as RoadView

  it("is drawn from one place to the other, however the roads are written", () => {
    const [a, b] = view.nodes.filter((n) => n.label).map((n) => n.cell)
    const way = workRoute(view, a, b)
    const back = workRoute(view, b, a)
    expect(way).not.toBeNull()
    expect(way!.metres).toBeGreaterThan(0)
    expect(back!.metres).toBe(way!.metres)
    expect(Math.hypot(way!.points[0].x - a.x, way!.points[0].z - a.z)).toBeLessThan(120)
    expect(Math.hypot(way!.points.at(-1)!.x - b.x, way!.points.at(-1)!.z - b.z)).toBeLessThan(120)
  })

  it("is not guessed for a place far from every road", () => {
    expect(workRoute(view, { x: 900_000, z: 900_000 }, view.nodes[0].cell)).toBeNull()
    expect(workRoute(null, { x: 0, z: 0 }, { x: 1, z: 1 })).toBeNull()
  })
})
