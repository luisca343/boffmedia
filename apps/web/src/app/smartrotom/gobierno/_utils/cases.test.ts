import { describe, it, expect } from "vitest"
import type { Apelacion, Aviso, Buscado, Denuncia, Expediente, Multa, Subasta } from "../_types"
import {
  bandeja,
  depCounts,
  filterCases,
  inBandeja,
  kindCounts,
  sliceCases,
  toCases,
  toAvisoCase,
  toMultaCase,
  casesOfPerson,
} from "./cases"

const NOW = Date.parse("2026-12-13T12:00:00Z")
const DAY = 86_400_000
const ago = (days: number) => new Date(NOW - days * DAY).toISOString()
const ahead = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString()
const person = (username: string) => ({ uuid: `u-${username}`, username })

// The fixtures only fill what the view model reads.
const denuncia = (over: Partial<Denuncia> = {}) =>
  ({ id: 1, code: "DEN-1", description: "Griefing en Mizu", status: "pending", accused: person("Lirael_"), createdAt: ago(1), ...over }) as unknown as Denuncia
// A fine is due seven days after it was issued, as the server stores it (`expiresAt`); a test sets it to null for an old fine.
const multa = (over: Partial<Multa> = {}) => {
  const createdAt = (over.createdAt as unknown as string | undefined) ?? ago(1)
  const expiresAt = new Date(Date.parse(createdAt) + 7 * DAY).toISOString()
  return { id: 2, code: "MUL-2", reason: "Ruido", status: "pending", player: person("Vela_"), createdAt, expiresAt, ...over } as unknown as Multa
}
const apelacion = (over: Partial<Apelacion> = {}) =>
  ({ id: 3, code: "APE-3", grounds: "Sin evidencia", status: "pending", player: person("Vela_"), createdAt: ago(2), ...over }) as unknown as Apelacion
const subasta = (over: Partial<Subasta> = {}) =>
  ({ id: 4, code: "SUB-4", town: "Mizu", number: 7, status: "live", bidder: null, endsAt: ahead(48), createdAt: ago(5), ...over }) as unknown as Subasta
const buscado = (over: Partial<Buscado> = {}) =>
  ({ id: 5, code: "BUS-5", offense: "Robo", status: "active", player: person("Lirael_"), createdAt: ago(3), ...over }) as unknown as Buscado
const aviso = (over: Partial<Aviso> = {}) =>
  ({ id: 7, code: "V-0007", buscadoId: 5, buscadoCode: "BUS-5", place: "Puerto de Mizu", status: "pending", reporter: person("Cala_"), createdAt: ago(1), ...over }) as unknown as Aviso
const expediente = (over: Partial<Expediente> = {}) =>
  ({ id: 6, code: "EXP-6", title: "Caso Mizu", dep: "justicia", status: "open", subject: person("Lirael_"), createdAt: ago(4), ...over }) as unknown as Expediente

describe("toCases", () => {
  it("flattens every kind with its department ink and person", () => {
    const cases = toCases(
      { denuncias: [denuncia()], multas: [multa()], apelaciones: [apelacion()], subastas: [subasta()], buscados: [buscado()], expedientes: [expediente()] },
      NOW,
    )
    const by = Object.fromEntries(cases.map((c) => [c.kind, c]))
    expect(by.denuncia).toMatchObject({ key: "denuncia:1", dep: "seguridad", ink: "seguridad", who: "Lirael_", open: true })
    expect(by.multa).toMatchObject({ dep: "hacienda", who: "Vela_", title: "Ruido" })
    expect(by.apelacion).toMatchObject({ dep: "justicia", who: "Vela_" })
    expect(by.subasta).toMatchObject({ dep: "urbanismo", who: null, title: "Mizu 7" })
    expect(by.buscado).toMatchObject({ dep: "seguridad", title: "Robo" })
    expect(by.expediente).toMatchObject({ dep: "justicia", title: "Caso Mizu" })
  })

  it("orders newest first", () => {
    const cases = toCases({ denuncias: [denuncia({ id: 1, createdAt: ago(5) }), denuncia({ id: 2, createdAt: ago(1) })] }, NOW)
    expect(cases.map((c) => c.id)).toEqual([2, 1])
  })

  it("falls back to justicia for an unknown expediente department", () => {
    expect(toCases({ expedientes: [expediente({ dep: "otra" })] }, NOW)[0].dep).toBe("justicia")
  })

  it("marks closed states as not open", () => {
    const cases = toCases(
      { denuncias: [denuncia({ status: "resolved" })], subastas: [subasta({ status: "closed" })], buscados: [buscado({ status: "captured" })], expedientes: [expediente({ status: "closed" })] },
      NOW,
    )
    expect(cases.every((c) => !c.open)).toBe(true)
  })
})

describe("fine status", () => {
  it("turns a pending fine older than seven days into late", () => {
    expect(toMultaCase(multa({ createdAt: ago(8) }), NOW)).toMatchObject({ status: "late", open: true })
    expect(toMultaCase(multa({ createdAt: ago(6) }), NOW).status).toBe("pending")
  })

  it("never marks a fine without a due date as late, however old it is", () => {
    expect(toMultaCase(multa({ createdAt: ago(30), expiresAt: null }), NOW)).toMatchObject({ status: "pending", open: true })
    expect(inBandeja(toMultaCase(multa({ createdAt: ago(30), expiresAt: null }), NOW), NOW)).toBe(false)
  })

  it("reads the stored due date, not the issue date", () => {
    expect(toMultaCase(multa({ createdAt: ago(8), expiresAt: ahead(24) }), NOW).status).toBe("pending")
    expect(toMultaCase(multa({ createdAt: ago(1), expiresAt: ago(0.5) }), NOW).status).toBe("late")
  })

  it("leaves a paid fine alone however old it is", () => {
    expect(toMultaCase(multa({ status: "paid", createdAt: ago(30) }), NOW)).toMatchObject({ status: "paid", open: false })
  })

  it("keeps an appealed fine open", () => {
    expect(toMultaCase(multa({ status: "appealed" }), NOW).open).toBe(true)
  })

  it("derives «appealed» from an open appeal: never late, never in the Bandeja", () => {
    const old = multa({ id: 12, createdAt: ago(9) })
    const c = toMultaCase(old, NOW, "pending")
    expect(c).toMatchObject({ status: "appealed", open: true })
    expect((c.raw as Multa).status).toBe("appealed")
    expect(inBandeja(c, NOW)).toBe(false)
    const list = toCases({ multas: [old], apelaciones: [apelacion({ multaId: 12 })] }, NOW)
    expect(list.find((x) => x.kind === "multa")?.status).toBe("appealed")
    expect(bandeja(list, NOW).map((x) => x.key)).toEqual(["apelacion:3"])
  })

  it("goes back to late once the appeal is decided", () => {
    const old = multa({ id: 12, createdAt: ago(9) })
    const list = toCases({ multas: [old], apelaciones: [apelacion({ multaId: 12, status: "upheld" })] }, NOW)
    expect(list.find((x) => x.kind === "multa")?.status).toBe("late")
  })
})

describe("inBandeja", () => {
  const all = toCases(
    {
      denuncias: [denuncia({ id: 1 }), denuncia({ id: 11, status: "resolved" })],
      multas: [multa({ id: 2, createdAt: ago(1) }), multa({ id: 12, createdAt: ago(9) })],
      apelaciones: [apelacion()],
      subastas: [subasta({ id: 4, endsAt: ahead(48) }), subasta({ id: 14, endsAt: ahead(5) }), subasta({ id: 24, endsAt: ahead(-2) })],
      buscados: [buscado()],
      expedientes: [expediente()],
    },
    NOW,
  )

  it("holds open reports and appeals, late fines and auctions closing within a day", () => {
    const keys = bandeja(all, NOW).map((c) => c.key).sort()
    expect(keys).toEqual(["apelacion:3", "denuncia:1", "multa:12", "subasta:14", "subasta:24"])
  })

  it("never holds wanted orders or expedientes", () => {
    expect(inBandeja(all.find((c) => c.kind === "buscado")!, NOW)).toBe(false)
    expect(inBandeja(all.find((c) => c.kind === "expediente")!, NOW)).toBe(false)
  })

  it("puts the longest wait first", () => {
    const ids = bandeja(all, NOW).map((c) => c.key)
    expect(ids[0]).toBe("multa:12")
  })
})

describe("filters and counts", () => {
  const cases = toCases(
    {
      denuncias: [denuncia({ id: 1, code: "DEN-A", description: "Ruido nocturno" }), denuncia({ id: 2, code: "DEN-B", status: "resolved" })],
      multas: [multa({ id: 3, code: "MUL-C", reason: "Pelea", player: person("Árbol_") })],
      expedientes: [expediente({ id: 4 })],
    },
    NOW,
  )

  it("filters by kind and by open or closed", () => {
    expect(filterCases(cases, { kind: "denuncia" })).toHaveLength(2)
    expect(filterCases(cases, { kind: "denuncia", state: "abiertos" })).toHaveLength(1)
    expect(filterCases(cases, { state: "cerrados" }).map((c) => c.code)).toEqual(["DEN-B"])
  })

  it("searches code, title and person without caring for case or accents", () => {
    expect(filterCases(cases, { q: "den-a" }).map((c) => c.code)).toEqual(["DEN-A"])
    expect(filterCases(cases, { q: "NOCTURNO" })).toHaveLength(1)
    expect(filterCases(cases, { q: "arbol" }).map((c) => c.code)).toEqual(["MUL-C"])
    expect(filterCases(cases, { q: "zzz" })).toHaveLength(0)
  })

  it("counts per kind with every other filter applied", () => {
    const counts = kindCounts(cases, { state: "abiertos", kind: "multa" })
    expect(counts.todo).toBe(3)
    expect(counts.denuncia).toBe(1)
    expect(counts.multa).toBe(1)
    expect(counts.expediente).toBe(1)
    expect(counts.subasta).toBe(0)
  })

  it("counts per department", () => {
    expect(depCounts(cases)).toMatchObject({ todo: 4, seguridad: 2, hacienda: 1, justicia: 1, urbanismo: 0 })
  })
})

describe("sliceCases", () => {
  const rows = toCases({ denuncias: Array.from({ length: 60 }, (_, i) => denuncia({ id: i + 1, code: `D-${i}`, createdAt: ago(i / 10) })) }, NOW)

  it("shows 25 rows and says there are more", () => {
    const page = sliceCases(rows, 1)
    expect(page.rows).toHaveLength(25)
    expect(page).toMatchObject({ hasMore: true, remaining: 35 })
  })

  it("appends 25 more per page and stops at the end", () => {
    expect(sliceCases(rows, 2).rows).toHaveLength(50)
    expect(sliceCases(rows, 3)).toMatchObject({ hasMore: false, remaining: 0 })
    expect(sliceCases(rows, 3).rows).toHaveLength(60)
  })

  it("never slices below one page and keeps a short list whole", () => {
    expect(sliceCases(rows, 0).rows).toHaveLength(25)
    expect(sliceCases(rows.slice(0, 3), 1)).toMatchObject({ hasMore: false })
  })
})

describe("casesOfPerson", () => {
  const all = toCases({ denuncias: [denuncia()], multas: [multa()], buscados: [buscado()], expedientes: [expediente()] }, NOW)

  it("lists the cases about one person and skips the one being read", () => {
    expect(casesOfPerson(all, "u-Lirael_").map((c) => c.key).sort()).toEqual(["buscado:5", "denuncia:1", "expediente:6"])
    expect(casesOfPerson(all, "u-Lirael_", "expediente:6").map((c) => c.key).sort()).toEqual(["buscado:5", "denuncia:1"])
  })

  it("finds nothing for an unknown person or no person", () => {
    expect(casesOfPerson(all, "u-nadie")).toEqual([])
    expect(casesOfPerson(all, null)).toEqual([])
  })
})

describe("avisos", () => {
  it("flattens a sighting as a seguridad case titled by its place", () => {
    const c = toAvisoCase(aviso())
    expect(c).toMatchObject({ key: "aviso:7", kind: "aviso", dep: "seguridad", title: "Puerto de Mizu", who: "Cala_", open: true })
  })

  it("never reads a masked reporter as a person", () => {
    const c = toAvisoCase(aviso({ reporter: { uuid: "reservado", username: "Reservado" } }))
    expect(c.who).toBeNull()
  })

  it("waits in the Bandeja while pending and leaves it once decided", () => {
    expect(inBandeja(toAvisoCase(aviso()), NOW)).toBe(true)
    expect(inBandeja(toAvisoCase(aviso({ status: "confirmed" })), NOW)).toBe(false)
    expect(toAvisoCase(aviso({ status: "discarded" })).open).toBe(false)
  })

  it("counts under its own kind chip", () => {
    const all = toCases({ avisos: [aviso(), aviso({ id: 8, code: "V-0008", status: "confirmed" })], buscados: [buscado()] }, NOW)
    expect(kindCounts(all, { state: "abiertos" }).aviso).toBe(1)
    expect(kindCounts(all, { state: "todos" }).aviso).toBe(2)
  })
})
