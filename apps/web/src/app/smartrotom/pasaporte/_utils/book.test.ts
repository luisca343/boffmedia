import { describe, expect, it } from "vitest"
import type { ChapterKey } from "../_types"
import { POR, SELLOS, type LayoutMode } from "./layout"
import {
  buildSpreads,
  chapterStatus,
  isUnreachable,
  packSellos,
  firstPositionOf,
  positionsOf,
  positionWithItem,
  readout,
  type BookView,
  type ChapterStatus,
} from "./book"

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`)

const okStatus = (): Record<ChapterKey, ChapterStatus> => ({
  indice: "ok",
  identidad: "ok",
  equipo: "ok",
  medallas: "ok",
  competiciones: "ok",
  temporada: "ok",
  logros: "ok",
  bitacora: "ok",
  cronica: "ok",
})

function view(over: Partial<BookView> = {}): BookView {
  return {
    issued: true,
    status: okStatus(),
    circuits: [
      { name: "Fukitsu", ids: ids("f", 8) },
      { name: "Narukami", ids: ids("n", 8) },
      { name: "Akina", ids: ids("a", 4) },
    ],
    ligas: ["liga1", "liga2"],
    frente: ["frente1"],
    logros: ids("l", 20).map((id) => ({ id, category: "Combates" })),
    stamps: ids("s", 20),
    milestones: ids("m", 41),
    battles: ids("b", 25),
    ranking: 11,
    ...over,
  }
}

const withStatus = (chapter: ChapterKey, status: ChapterStatus) =>
  view({ status: { ...okStatus(), [chapter]: status } })

const of = (spreads: ReturnType<typeof buildSpreads>, chapter: string) =>
  spreads.filter((s) => s.chapter === chapter)

describe("buildSpreads — shape of the book", () => {
  it("runs front cover, chapters in binding order, back cover", () => {
    const s = buildSpreads(view(), "wide")
    expect(s[0].chapter).toBe("cover")
    expect(s[0].left).toBeNull()
    expect(s[0].right?.kind).toBe("cover")
    const order = s.map((x) => x.chapter).filter((c, i, a) => a.indexOf(c) === i)
    expect(order).toEqual([
      "cover",
      "indice",
      "identidad",
      "equipo",
      "medallas",
      "competiciones",
      "temporada",
      "logros",
      "bitacora",
      "cronica",
      "back",
    ])
  })

  it("puts the back cover alone on the last left leaf", () => {
    const last = buildSpreads(view(), "wide").at(-1)!
    expect(last.chapter).toBe("back")
    expect(last.left?.kind).toBe("back")
    expect(last.right).toBeNull()
  })

  it("Temporada opens with the seal and the figures", () => {
    const [t] = of(buildSpreads(view(), "wide"), "temporada")
    expect(t.left?.kind).toBe("temporadaSello")
    expect(t.right?.kind).toBe("cifras")
  })

  it("Temporada: the first Combates leaf faces the Tabla, then Combates pairs by POR.combates", () => {
    const t = of(buildSpreads(view({ battles: ids("b", 25) }), "wide"), "temporada")
    expect(t.map((s) => [s.left?.kind, s.right?.kind])).toEqual([
      ["temporadaSello", "cifras"],
      ["combates", "tabla"],
      ["combates", "combates"],
    ])
    expect(t[1].left?.ids).toHaveLength(10)
    expect(t[2].left?.ids).toHaveLength(10)
    expect(t[2].right?.ids).toHaveLength(5)
    expect(t[2].right?.from).toBe(21)
    expect(t[2].right?.total).toBe(25)
  })

  it("Temporada: an odd last Combates leaf faces an empty page; compact holds 7 per leaf", () => {
    const wide = of(buildSpreads(view({ battles: ids("b", 20) }), "wide"), "temporada")
    expect(wide.at(-1)?.right?.kind).toBe("vacia")
    const compact = of(buildSpreads(view({ battles: ids("b", 7) }), "compact"), "temporada")
    expect(compact).toHaveLength(2)
    expect(compact[1].left?.ids).toHaveLength(7)
  })

  it("Temporada with no battle yet: the state leaf faces the Tabla when there is a ranking, else a blank", () => {
    const withTable = of(buildSpreads(view({ status: { ...okStatus(), temporada: "empty" }, ranking: 8 }), "wide"), "temporada")
    expect(withTable).toHaveLength(1)
    expect([withTable[0].left?.kind, withTable[0].left?.status, withTable[0].right?.kind]).toEqual(["estado", "empty", "tabla"])
    const none = of(buildSpreads(view({ status: { ...okStatus(), temporada: "empty" }, ranking: 0 }), "wide"), "temporada")
    expect([none[0].left?.kind, none[0].right?.kind]).toEqual(["estado", "vacia"])
  })

  it("Temporada: battles or ranking that are not lists keep the seal and figures and turn the rest into the error state", () => {
    for (const over of [{ battles: null }, { ranking: null }]) {
      const t = of(buildSpreads(view(over), "wide"), "temporada")
      expect(t).toHaveLength(2)
      expect(t[0].left?.kind).toBe("temporadaSello")
      expect([t[1].left?.kind, t[1].left?.status]).toEqual(["estado", "error"])
    }
  })
})

describe("buildSpreads — leaf counts per mode", () => {
  it("logros pack by weight: 9 per leaf wide, 6 compact", () => {
    const lists = (mode: "wide" | "narrow" | "compact" | "phone") =>
      buildSpreads(view(), mode)
        .filter((s) => s.left?.kind === "lista")
        .map((s) => s.left!.ids!.length)
    expect(lists("wide")).toEqual([9, 9, 2])
    expect(lists("compact")).toEqual([6, 6, 6, 2])
    expect(lists("narrow")).toEqual([8, 8, 4])
  })

  it("a category heading weighs more, so alternating categories fit fewer rows", () => {
    const alternating = ids("l", 20).map((id, i) => ({ id, category: i % 2 ? "A" : "B" }))
    const lists = buildSpreads(view({ logros: alternating }), "wide")
      .filter((s) => s.left?.kind === "lista")
      .map((s) => s.left!.ids!.length)
    expect(lists[0]).toBeLessThan(9)
  })

  it("every logro list leaf has a ficha facing it", () => {
    for (const s of buildSpreads(view(), "wide").filter((x) => x.left?.kind === "lista")) {
      expect(s.right?.kind).toBe("ficha")
      expect(s.ficha).toBe(true)
    }
  })

  it("sellos (circuits): 3 per leaf wide, 2 compact, a ficha facing each", () => {
    const wide = of(buildSpreads(view(), "wide"), "medallas")
    expect(wide).toHaveLength(1)
    expect(wide[0].left?.groups).toHaveLength(3)
    const compact = of(buildSpreads(view(), "compact"), "medallas")
    expect(compact.map((s) => s.left?.groups?.length)).toEqual([2, 1])
    expect(compact.every((s) => s.right?.kind === "ficha" && s.ficha)).toBe(true)
    expect(compact[0].left?.first).toBe(true)
    expect(compact[1].left?.first).toBe(false)
  })

  it("Competiciones is one spread of larger seals with two groups (a short list)", () => {
    const [c] = of(buildSpreads(view(), "wide"), "competiciones")
    expect(c.left?.large).toBe(true)
    expect(c.left?.groups?.map((g) => g.key)).toEqual(["ligas", "frente"])
  })

  it("bitacora stamps: 9 per leaf wide, 6 compact, an odd last leaf faces an empty page", () => {
    const wide = of(buildSpreads(view(), "wide"), "bitacora")
    expect(
      wide.map((s) => [s.left?.ids?.length, s.right?.kind === "vacia" ? 0 : s.right?.ids?.length]),
    ).toEqual([
      [9, 9],
      [2, 0],
    ])
    // The blank verso of a pair is genuine filler: it keeps its «Página en blanco» notice.
    expect(wide[1].right).toMatchObject({ kind: "vacia" })
    expect(wide[1].right?.mute).toBeFalsy()
    const compact = of(buildSpreads(view(), "compact"), "bitacora")
    expect(compact).toHaveLength(2)
    expect(compact[0].left?.ids).toHaveLength(6)
  })

  it("cronica entries: 8 per leaf wide, 5 compact; numbering carries across leaves", () => {
    const wide = of(buildSpreads(view(), "wide"), "cronica")
    expect(wide).toHaveLength(3)
    expect(wide[0].left?.first).toBe(true)
    expect(wide[0].right?.from).toBe(9)
    expect(wide[0].left?.total).toBe(41)
    const compact = of(buildSpreads(view(), "compact"), "cronica")
    expect(compact).toHaveLength(5)
  })
})

describe("sellos by rows — long circuits make more leaves", () => {
  // The real dev trainer: 26 gym badges in circuits of 9 / 9 / 4 / 4 (the design sample had 8s).
  const circuits = [
    { name: "Fukitsu", ids: ids("f", 9) },
    { name: "Narukami", ids: ids("n", 9) },
    { name: "Akina", ids: ids("a", 4) },
    { name: "Noveles", ids: ids("v", 4) },
  ]
  const modes: LayoutMode[] = ["wide", "narrow", "compact", "phone"]
  const groups = circuits.map((c) => ({ key: c.name, ids: c.ids }))

  /** Height of a leaf's content by the SAME model the pager uses. */
  const height = (page: { ids: string[] }[], mode: LayoutMode, large: boolean, first: boolean) => {
    const fit = SELLOS[mode]
    const cols = large ? fit.colsLarge : fit.cols
    const row = large ? fit.rowLarge : fit.row
    return (
      (first ? fit.total : 0) + page.reduce((h, g) => h + fit.head + Math.ceil(g.ids.length / cols) * row, 0)
    )
  }

  it.each(modes)("%s: no leaf overflows, nothing is lost or reordered", (mode) => {
    for (const large of [false, true]) {
      const pages = packSellos(groups, mode, large)
      pages.forEach((page, i) => {
        expect(height(page, mode, large, i === 0)).toBeLessThanOrEqual(SELLOS[mode].cap)
        expect(page.length).toBeLessThanOrEqual(POR[mode].circ)
      })
      expect(pages.flatMap((p) => p.flatMap((g) => g.ids))).toEqual(circuits.flatMap((c) => c.ids))
    }
  })

  it("a circuit that continues repeats its heading on the next leaf (cont)", () => {
    const pages = packSellos(groups, "phone", false)
    // 4 per row: the 9 Fukitsu badges are 3 rows, Narukami takes what is left and goes on.
    expect(pages[0][0]).toEqual({ key: "Fukitsu", ids: ids("f", 9) })
    const cont = pages.flat().filter((g) => g.cont)
    expect(cont.length).toBeGreaterThan(0)
    expect(cont.every((g) => g.key === "Narukami")).toBe(true)
    expect(pages.flat().filter((g) => g.key === "Narukami").map((g) => !!g.cont)).toEqual([false, true])
  })

  it("compact: the first leaf is one 9-badge circuit, the rest follow", () => {
    const pages = packSellos(groups, "compact", false)
    expect(pages[0].map((g) => g.key)).toEqual(["Fukitsu"])
    expect(pages.length).toBeGreaterThan(2)
  })

  it("narrow and wide: two 9-badge circuits fill the first leaf", () => {
    for (const mode of ["wide", "narrow"] as const) {
      const pages = packSellos(groups, mode, false)
      expect(pages[0].map((g) => g.key)).toEqual(["Fukitsu", "Narukami"])
      expect(pages[1].map((g) => g.key)).toEqual(["Akina", "Noveles"])
    }
  })

  it("buildSpreads: every leaf has a ficha, only the first carries `first`, ids stay flat", () => {
    for (const mode of modes) {
      const s = of(buildSpreads(view({ circuits }), mode), "medallas")
      expect(s.length).toBeGreaterThan(1)
      expect(s.map((x) => !!x.left?.first)).toEqual(s.map((_, i) => i === 0))
      expect(s.every((x) => x.ficha && x.right?.kind === "ficha")).toBe(true)
      expect(s.flatMap((x) => x.left?.ids ?? [])).toEqual(circuits.flatMap((c) => c.ids))
    }
  })

  it("Competiciones paginates the same way, with the larger seals", () => {
    const v = view({ ligas: ids("lg", 4), frente: ids("fr", 5) })
    for (const mode of modes) {
      const s = of(buildSpreads(v, mode), "competiciones")
      expect(s.every((x) => x.left?.large && x.ficha)).toBe(true)
      expect(s.flatMap((x) => x.left?.ids ?? [])).toEqual([...ids("lg", 4), ...ids("fr", 5)])
      s.forEach((x, i) => {
        expect(height(x.left?.groups ?? [], mode, true, i === 0)).toBeLessThanOrEqual(SELLOS[mode].cap)
      })
    }
  })

  it("no seals at all is one empty leaf, not none", () => {
    expect(packSellos([], "wide", false)).toEqual([[]])
  })
})

describe("positionsOf — phone flattening", () => {
  it("a desk spread is one position", () => {
    const spreads = buildSpreads(view(), "wide")
    expect(positionsOf(spreads, false)).toHaveLength(spreads.length)
  })

  it("on a phone every leaf is a position, except ficha and empty right leaves", () => {
    const spreads = buildSpreads(view(), "phone")
    const phone = positionsOf(spreads, true)
    const skipped = ["ficha", "vacia", "carga"]
    for (const p of phone.filter((x) => x.side === "r")) {
      expect(skipped).not.toContain(p.leaves[0].kind)
    }
    expect(phone.some((p) => p.leaves[0].kind === "ficha")).toBe(false)
    // the left of a ficha spread is still there: the list is readable, the ficha is a sheet
    expect(phone.some((p) => p.leaves[0].kind === "lista")).toBe(true)
    expect(phone.length).toBeGreaterThan(positionsOf(spreads, false).length)
  })

  it("the cover and the back cover are single positions on a phone", () => {
    const phone = positionsOf(buildSpreads(view(), "phone"), true)
    expect(phone[0].leaves[0].kind).toBe("cover")
    expect(phone.at(-1)!.leaves[0].kind).toBe("back")
  })

  it("a skeleton spread is one position on a phone, an empty-state spread too", () => {
    const loading = positionsOf(buildSpreads(withStatus("logros", "loading"), "phone"), true)
    expect(loading.filter((p) => p.chapter === "logros")).toHaveLength(1)
    const empty = positionsOf(buildSpreads(withStatus("equipo", "empty"), "phone"), true)
    expect(empty.filter((p) => p.chapter === "equipo")).toHaveLength(1)
  })
})

describe("buildSpreads — states collapse to one spread", () => {
  it("error: one spread per chapter, an error leaf facing MUTE paper", () => {
    const s = of(buildSpreads(withStatus("medallas", "error"), "wide"), "medallas")
    expect(s).toHaveLength(1)
    expect(s[0].left).toMatchObject({ kind: "estado", status: "error" })
    expect(s[0].right).toMatchObject({ kind: "vacia", mute: true })
    expect(s[0].ficha).toBe(false)
  })

  it("loading: one spread of skeletons, whatever the chapter would hold", () => {
    for (const chapter of ["logros", "bitacora", "cronica", "medallas"] as const) {
      const s = of(buildSpreads(withStatus(chapter, "loading"), "wide"), chapter)
      expect(s).toHaveLength(1)
      expect(s[0].left?.kind).toBe("carga")
      expect(s[0].right?.kind).toBe("carga")
      expect(s[0].ficha).toBe(false)
    }
  })

  it("a failed chapter does not take its neighbours down", () => {
    const s = buildSpreads(withStatus("logros", "error"), "wide")
    expect(of(s, "cronica").length).toBeGreaterThan(0)
    expect(of(s, "indice")).toHaveLength(1)
  })

  it("offline team and empty team are different states", () => {
    const off = of(buildSpreads(withStatus("equipo", "offline"), "wide"), "equipo")[0]
    const empty = of(buildSpreads(withStatus("equipo", "empty"), "wide"), "equipo")[0]
    expect(off.left?.status).toBe("offline")
    expect(empty.left?.status).toBe("empty")
  })

  it("an empty temporada is a state spread, not a zeroed ladder", () => {
    const [t] = of(buildSpreads(view({ status: { ...okStatus(), temporada: "empty" }, ranking: 0 }), "wide"), "temporada")
    expect(t.left).toMatchObject({ kind: "estado", status: "empty" })
    expect(t.right?.kind).toBe("vacia")
  })

  it("no stamps, or no milestones, is an empty state", () => {
    const b = of(buildSpreads(view({ stamps: [] }), "wide"), "bitacora")
    expect(b).toHaveLength(1)
    expect(b[0].left).toMatchObject({ kind: "estado", status: "empty" })
    const c = of(buildSpreads(view({ milestones: [] }), "wide"), "cronica")
    expect(c[0].left).toMatchObject({ kind: "estado", status: "empty" })
  })

  it("the index is always drawn, even if every other chapter failed", () => {
    const all = okStatus()
    for (const k of Object.keys(all) as ChapterKey[]) all[k] = "error"
    const s = buildSpreads(view({ status: all }), "wide")
    expect(of(s, "indice")[0].left?.kind).toBe("indice")
  })
})

describe("no passport", () => {
  it("is the closed cover and nothing else; positions are locked to it", () => {
    const s = buildSpreads(view({ issued: false }), "wide")
    expect(s).toHaveLength(1)
    expect(s[0].right?.kind).toBe("cover")
    const pos = positionsOf(s, false)
    expect(pos).toHaveLength(1)
    expect(firstPositionOf(pos, "cronica")).toBe(0)
    expect(positionsOf(s, true)).toHaveLength(1)
  })
})

describe("visitor", () => {
  const visitor = (over: Partial<BookView> = {}) => view({ visitor: true, ...over })

  it("faces the Índice with the highlights, never the next steps", () => {
    const owner = of(buildSpreads(view(), "wide"), "indice")[0]
    const guest = of(buildSpreads(visitor(), "wide"), "indice")[0]
    expect(owner.right?.kind).toBe("pasos")
    expect(guest.left?.kind).toBe("indice")
    expect(guest.right?.kind).toBe("destacadosVisita")
  })

  it("ends the Bitácora on ONE sealed leaf after the stamps", () => {
    const n = POR.wide.sellos
    // 20 stamps = 2 leaves of 9 (+ 2): the sealed leaf is the leaf right after the last stamp leaf.
    const spreads = of(buildSpreads(visitor({ stamps: ids("s", 20) }), "wide"), "bitacora")
    const leaves = spreads.flatMap((s) => [s.left, s.right]).filter((l) => l && l.kind !== "vacia")
    const kinds = leaves.map((l) => (l!.kind === "estado" ? `estado:${l!.status}` : l!.kind))
    expect(kinds.filter((k) => k === "estado:sealed")).toHaveLength(1)
    expect(kinds.at(-1)).toBe("estado:sealed")
    expect(kinds.filter((k) => k === "visados")).toHaveLength(Math.ceil(20 / n))
    // the stamps are still all there
    expect(leaves.flatMap((l) => l!.ids ?? [])).toEqual(ids("s", 20))
  })

  it("seals a book whose stamps fit one leaf: stamps left, sealed right", () => {
    const [spread] = of(buildSpreads(visitor({ stamps: ids("s", 3) }), "wide"), "bitacora")
    expect(spread.left?.kind).toBe("visados")
    expect(spread.right).toMatchObject({ kind: "estado", status: "sealed" })
  })

  it("with no stamps: the empty state on the left, the sealed leaf on the right", () => {
    const [spread] = of(buildSpreads(visitor({ stamps: [] }), "wide"), "bitacora")
    expect(spread.left).toMatchObject({ kind: "estado", status: "empty" })
    expect(spread.right).toMatchObject({ kind: "estado", status: "sealed" })
  })

  it("leaves the owner's Bitácora without a sealed leaf", () => {
    const spreads = of(buildSpreads(view({ stamps: ids("s", 3) }), "wide"), "bitacora")
    expect(spreads.flatMap((s) => [s.left, s.right]).some((l) => l?.status === "sealed")).toBe(false)
    const [empty] = of(buildSpreads(view({ stamps: [] }), "wide"), "bitacora")
    expect(empty.right?.kind).toBe("vacia")
  })

  it("a failed Bitácora read stays an error state, not a sealed leaf", () => {
    const [spread] = of(buildSpreads(visitor({ status: { ...okStatus(), bitacora: "error" } }), "wide"), "bitacora")
    expect(spread.left).toMatchObject({ kind: "estado", status: "error" })
  })

  it("on a phone the sealed leaf is its own turnable position", () => {
    const spreads = buildSpreads(visitor({ stamps: ids("s", 3) }), "phone")
    const sealed = positionsOf(spreads, true).filter((p) => p.leaves[0].status === "sealed")
    expect(sealed).toHaveLength(1)
  })

  it("not issued: the closed cover only, positions locked", () => {
    const s = buildSpreads(visitor({ issued: false }), "wide")
    expect(s).toHaveLength(1)
    expect(positionsOf(s, false)).toHaveLength(1)
    expect(positionsOf(s, true)).toHaveLength(1)
  })
})

describe("positions: lookup and readout", () => {
  const spreads = buildSpreads(view(), "wide")
  const pos = positionsOf(spreads, false)

  it("firstPositionOf finds a chapter's first position", () => {
    expect(firstPositionOf(pos, "cover")).toBe(0)
    expect(firstPositionOf(pos, "indice")).toBe(1)
    expect(pos[firstPositionOf(pos, "cronica")].chapter).toBe("cronica")
    expect(pos[firstPositionOf(pos, "back")].chapter).toBe("back")
  })

  it("positionWithItem finds an item inside a group, a list or a timeline", () => {
    expect(pos[positionWithItem(pos, "n3")].chapter).toBe("medallas")
    expect(pos[positionWithItem(pos, "liga2")].chapter).toBe("competiciones")
    expect(pos[positionWithItem(pos, "l15")].chapter).toBe("logros")
    expect(pos[positionWithItem(pos, "m30")].chapter).toBe("cronica")
    expect(positionWithItem(pos, "nope")).toBe(-1)
  })

  it("positionWithItem can be told which chapter it means", () => {
    const both = buildSpreads(
      view({ circuits: [{ name: "X", ids: ["gym1"] }], logros: [{ id: "gym1", category: "Gimnasios" }] }),
      "wide",
    )
    const p = positionsOf(both, false)
    expect(p[positionWithItem(p, "gym1")].chapter).toBe("medallas")
    expect(p[positionWithItem(p, "gym1", "logros")].chapter).toBe("logros")
  })

  it("readout counts positions inside the chapter", () => {
    const first = firstPositionOf(pos, "cronica")
    expect(readout(pos, first)).toEqual({ chapter: "cronica", n: 1, m: 3 })
    expect(readout(pos, first + 2)).toEqual({ chapter: "cronica", n: 3, m: 3 })
    expect(readout(pos, 0)).toMatchObject({ chapter: "cover" })
  })
})

describe("chapterStatus", () => {
  const ok = { isPending: false, isError: false }
  const base = {
    profile: ok,
    team: { ...ok, data: [{}] },
    achievements: ok,
    logros: ok,
    season: { ...ok, data: { season: {}, standing: { battles: 3 } } },
    ledger: ok,
  }

  it("is all ok when every read is", () => {
    expect(Object.values(chapterStatus(base)).every((s) => s === "ok")).toBe(true)
  })

  it("an UNREACHABLE team read is OFFLINE; an empty team is EMPTY", () => {
    const failed = (error: unknown) => ({ isPending: false, isError: true, error })
    // fetch() rejecting is a TypeError; a gateway down is 502 / 503 / 504.
    expect(chapterStatus({ ...base, team: failed(new TypeError("Failed to fetch")) }).equipo).toBe("offline")
    for (const statusCode of [502, 503, 504]) {
      expect(chapterStatus({ ...base, team: failed({ statusCode }) }).equipo).toBe("offline")
    }
    expect(chapterStatus({ ...base, team: { ...ok, data: [] } }).equipo).toBe("empty")
  })

  it("any OTHER team failure is an error chapter, not «Sin conexión»", () => {
    const failed = (error: unknown) => ({ isPending: false, isError: true, error })
    for (const statusCode of [400, 401, 403, 404, 500]) {
      expect(chapterStatus({ ...base, team: failed({ statusCode }) }).equipo).toBe("error")
    }
    expect(chapterStatus({ ...base, team: failed(new SyntaxError("bad json")) }).equipo).toBe("error")
    expect(chapterStatus({ ...base, team: failed(undefined) }).equipo).toBe("error")
    expect(isUnreachable(null)).toBe(false)
  })

  it("error beats loading, and either of two reads fails the chapter", () => {
    const s = chapterStatus({
      ...base,
      achievements: { isPending: true, isError: false },
      logros: { isPending: false, isError: true },
    })
    expect(s.medallas).toBe("error")
    expect(s.competiciones).toBe("error")
    expect(s.cronica).toBe("error")
    expect(s.bitacora).toBe("loading")
  })

  it("no season, or no battle yet, is an empty temporada", () => {
    expect(
      chapterStatus({ ...base, season: { ...ok, data: { season: null, standing: null } } }).temporada,
    ).toBe("empty")
    expect(
      chapterStatus({ ...base, season: { ...ok, data: { season: {}, standing: { battles: 0 } } } }).temporada,
    ).toBe("empty")
    expect(chapterStatus({ ...base, season: { isPending: true } }).temporada).toBe("loading")
    expect(chapterStatus({ ...base, season: { isError: true } }).temporada).toBe("error")
  })

  it("the ledger only matters when it is part of the book", () => {
    expect(chapterStatus({ ...base, ledger: { isError: true } }).bitacora).toBe("error")
    expect(chapterStatus({ ...base, ledger: null }).bitacora).toBe("ok")
    const { ledger: _omit, ...noLedger } = base
    expect(chapterStatus(noLedger).bitacora).toBe("ok")
  })

  it("a stats failure does not change any chapter status", () => {
    const s = chapterStatus({ ...base, stats: { isError: true } })
    expect(s.identidad).toBe("ok")
  })

  it("the index is always ok", () => {
    expect(chapterStatus({ ...base, profile: { isError: true } }).indice).toBe("ok")
  })
})
