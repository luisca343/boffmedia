import type { ChapterKey } from "../_types"
import { POR, SELLOS, type LayoutMode } from "./layout"

/**
 * The whole book as DATA.
 *
 * `buildSpreads` turns "what the trainer has" into the sequence of two-leaf spreads;
 * `positionsOf` flattens that into the turnable positions of a given layout (a desk spread is one
 * position, a phone shows one leaf at a time); the small helpers answer "where is chapter X",
 * "where is this ficha" and "what does the bar read". Ported from the design's `libro()` and
 * position code. No React, no DOM and — on purpose — no query: a chapter's STATUS is computed by
 * `chapterStatus()` from the reads and passed in, so this module never decides what a failed
 * request means and a failure can never turn into an empty page.
 *
 * Leaves carry item IDS, never the items: the components look the data up by id.
 */

// ── Status ──────────────────────────────────────────────────────────────────

/** What a chapter can be at the moment it is drawn. */
export type ChapterStatus = "ok" | "loading" | "error" | "offline" | "empty"

/** A read, flattened. Structural, so the module imports nothing from the hooks. */
export interface SourceLike {
  isPending?: boolean
  isError?: boolean
  /** The failure itself, when there is one: what tells «the game server is down» from any other error. */
  error?: unknown
  data?: unknown
}

export interface BookSources {
  profile: SourceLike
  /** Not used for a chapter status (a stats failure only blanks its own figures) but accepted. */
  stats?: SourceLike
  team: SourceLike
  achievements: SourceLike
  logros: SourceLike
  season: SourceLike
  /** Owner only. Omit (or `null`) when the ledger is not part of this book. */
  ledger?: SourceLike | null
}

/** error beats loading beats ok: a chapter with one failed read is an error, retry refetches all. */
function combine(...sources: (SourceLike | null | undefined)[]): "ok" | "loading" | "error" {
  let loading = false
  for (const source of sources) {
    if (!source) continue
    if (source.isError) return "error"
    if (source.isPending) loading = true
  }
  return loading ? "loading" : "ok"
}

/**
 * The game server cannot be reached: the request never got an answer (a `fetch` that throws a
 * `TypeError`), or a gateway said the upstream is down (502 / 503 / 504). Anything else — a 401, a
 * 404, a 500 — is the read FAILING, not the server being away, and is a plain `error`.
 */
export function isUnreachable(error: unknown): boolean {
  if (error instanceof TypeError) return true
  const status = (error as { statusCode?: unknown } | null | undefined)?.statusCode
  return status === 502 || status === 503 || status === 504
}

/**
 * Chapter by chapter, which reads it depends on:
 *
 *   indice                always drawn (a failed source prints «—» in its note)
 *   identidad             profile
 *   equipo                team (unreachable = `offline`, any other failure = `error`, NEVER «Sin equipo
 *                         activo»; [] = `empty`)
 *   medallas, competiciones   achievements + logros
 *   temporada             season (no season, or no battle yet = `empty`)
 *   logros                logros
 *   bitacora              achievements + ledger
 *   cronica               achievements + logros + profile
 */
export function chapterStatus(sources: BookSources): Record<ChapterKey, ChapterStatus> {
  const team = combine(sources.team)
  const season = combine(sources.season)

  const seasonData = sources.season.data as
    | { season?: unknown; standing?: { battles?: number } | null }
    | null
    | undefined
  const seasonEmpty =
    !seasonData ||
    !seasonData.season ||
    !seasonData.standing ||
    !(typeof seasonData.standing.battles === "number" && seasonData.standing.battles > 0)

  const teamData = sources.team.data
  const teamEmpty = Array.isArray(teamData) && teamData.length === 0

  return {
    indice: "ok",
    identidad: combine(sources.profile),
    equipo:
      team === "error"
        ? isUnreachable(sources.team.error)
          ? "offline"
          : "error"
        : team === "loading" ? "loading" : teamEmpty ? "empty" : "ok",
    medallas: combine(sources.achievements, sources.logros),
    competiciones: combine(sources.achievements, sources.logros),
    temporada: season === "ok" && seasonEmpty ? "empty" : season,
    logros: combine(sources.logros),
    bitacora: combine(sources.achievements, sources.ledger),
    cronica: combine(sources.achievements, sources.logros, sources.profile),
  }
}

// ── Leaves and spreads ──────────────────────────────────────────────────────

/** A spread belongs to a chapter, or is the front / back cover. */
export type SpreadKey = "cover" | ChapterKey | "back"

export type LeafKind =
  | "cover"
  | "back"
  | "indice"
  | "pasos"
  | "destacadosVisita"
  | "identidad"
  | "carne"
  | "equipo"
  | "fichaMon"
  | "sellos"
  | "ficha"
  | "temporadaSello"
  | "cifras"
  | "combates"
  | "tabla"
  | "resumen"
  | "destacados"
  | "lista"
  | "visados"
  | "cronica"
  | "estado"
  | "carga"
  | "vacia"

export interface LeafGroup {
  /** A circuit's name (Medallas), or "ligas" / "frente" (Competiciones). */
  key: string
  ids: string[]
  /** The circuit (or league list) goes on from the previous leaf: its heading is repeated «(cont.)». */
  cont?: boolean
}

export interface Leaf {
  kind: LeafKind
  chapter: SpreadKey
  /** The items drawn on this leaf, by id, in order. */
  ids?: string[]
  /** `sellos` only: the leaf's groups. */
  groups?: LeafGroup[]
  /** 1-based number of the first item on this leaf, among all of the chapter's. */
  from?: number
  /** How many items the chapter has in all. */
  total?: number
  /** The first leaf of its kind in the chapter (it carries the chapter header). */
  first?: boolean
  /** `sellos` in Competiciones: the larger seals. */
  large?: boolean
  /** `estado` only: which state it tells. `sealed` = the visitor's Bitácora, whose visas are the holder's alone. */
  status?: "error" | "offline" | "empty" | "sealed"
  /** `vacia` only: plain paper with no notice (the page facing a state leaf). */
  mute?: boolean
}

export interface Spread {
  chapter: SpreadKey
  left: Leaf | null
  right: Leaf | null
  /**
   * The right leaf is a ficha of the item chosen on the left. On a phone there is no room for
   * it, so it becomes a sheet and takes no position of its own.
   */
  ficha: boolean
}

export interface BookView {
  /** The trainer has a passport. False = the book is the closed cover and nothing else (positions locked). */
  issued: boolean
  /** Reading someone else's book: Índice faces the highlights, Bitácora ends on the sealed leaf. */
  visitor?: boolean
  status: Record<ChapterKey, ChapterStatus>
  /** Gym badges grouped by circuit, in the order the API lists them. */
  circuits: { name: string; ids: string[] }[]
  ligas: string[]
  frente: string[]
  /** Every logro, in list order, with the category that groups it. */
  logros: { id: string; category: string }[]
  /** Stamp ids, oldest first. */
  stamps: string[]
  /** Milestone ids, oldest first. */
  milestones: string[]
  /** Season battle ids (the replay id as text), newest first. `null` = the payload was not a list. */
  battles: string[] | null
  /** How many rows the season ranking window has. `null` = the payload was not a list. */
  ranking: number | null
}

/** Split into pieces of `n`; an empty list still yields ONE empty piece (the leaf is drawn empty). */
function chunk<T>(items: readonly T[], n: number): T[][] {
  const size = Math.max(1, n)
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out.length ? out : [[]]
}

/** How many logro rows fit a leaf: a row weighs 1, a category heading adds 0.52, and 0.6 of slack. */
function packLogros(logros: BookView["logros"], capacity: number): BookView["logros"][] {
  const pages: BookView["logros"][] = []
  let current: BookView["logros"] = []
  let weight = 0
  let lastCategory: string | null = null

  for (const logro of logros) {
    let w = 1 + (current.length === 0 || logro.category !== lastCategory ? 0.52 : 0)
    if (current.length && weight + w > capacity + 0.6) {
      pages.push(current)
      current = []
      weight = 0
      w = 1.52
    }
    current.push(logro)
    weight += w
    lastCategory = logro.category
  }
  if (current.length) pages.push(current)
  return pages
}

const leaf = (kind: LeafKind, chapter: SpreadKey, extra?: Omit<Leaf, "kind" | "chapter">): Leaf => ({
  kind,
  chapter,
  ...extra,
})

/** One spread that tells a chapter's state (loading, error, offline, empty) and nothing else. */
function stateSpread(chapter: ChapterKey, status: Exclude<ChapterStatus, "ok">): Spread {
  if (status === "loading") {
    // Loading collapses to ONE spread of skeletons per chapter, whatever the chapter would hold.
    return { chapter, left: leaf("carga", chapter), right: leaf("carga", chapter), ficha: false }
  }
  return {
    chapter,
    left: leaf("estado", chapter, { status }),
    right: leaf("vacia", chapter, { mute: true }),
    ficha: false,
  }
}

/**
 * Lay Sellos groups out on leaves by ROWS, not by group: a circuit with more seals than a row
 * holds takes several rows, and one that does not fit what is left of the leaf goes on to the
 * next with its heading repeated (`cont`). A leaf holds at most `POR[mode].circ` headings.
 * Long content makes more leaves — it never overflows the paper.
 */
export function packSellos(groups: readonly LeafGroup[], mode: LayoutMode, large: boolean): LeafGroup[][] {
  const fit = SELLOS[mode]
  const cols = large ? fit.colsLarge : fit.cols
  const row = large ? fit.rowLarge : fit.row
  const maxGroups = POR[mode].circ

  const pages: LeafGroup[][] = []
  let page: LeafGroup[] = []
  let used = 0
  // The first leaf also carries the running total.
  let budget = fit.cap - fit.total
  const flush = () => {
    pages.push(page)
    page = []
    used = 0
    budget = fit.cap
  }

  for (const group of groups) {
    let rest = group.ids
    let cont = !!group.cont
    while (rest.length) {
      const rows = Math.floor((budget - used - fit.head) / row)
      if ((rows < 1 || page.length >= maxGroups) && page.length) {
        flush()
        continue
      }
      const take = Math.min(rest.length, Math.max(1, rows) * cols)
      page.push({ key: group.key, ids: rest.slice(0, take), ...(cont ? { cont } : {}) })
      used += fit.head + Math.ceil(take / cols) * row
      rest = rest.slice(take)
      cont = true
    }
  }
  if (page.length || !pages.length) pages.push(page)
  return pages
}

/**
 * The spreads of the book, front cover to back cover.
 *
 * A chapter that is loading, failed, offline or empty is ONE spread telling that, never a
 * zeroed list. Without a passport there is only the closed cover.
 */
export function buildSpreads(view: BookView, mode: LayoutMode): Spread[] {
  const n = POR[mode]
  const cover: Spread = { chapter: "cover", left: null, right: leaf("cover", "cover"), ficha: false }
  if (!view.issued) return [cover]

  const spreads: Spread[] = [cover]
  const st = view.status
  const push = (s: Spread) => spreads.push(s)

  // indice — always drawn: failed sources print «—» inside it, the book itself stays readable.
  push({
    chapter: "indice",
    left: leaf("indice", "indice"),
    right: leaf(view.visitor ? "destacadosVisita" : "pasos", "indice"),
    ficha: false,
  })

  // identidad — the identity page and the carné
  if (st.identidad !== "ok") push(stateSpread("identidad", st.identidad))
  else
    push({
      chapter: "identidad",
      left: leaf("identidad", "identidad"),
      right: leaf("carne", "identidad"),
      ficha: false,
    })

  // equipo — the list and the facing ficha of the chosen Pokémon
  if (st.equipo !== "ok") push(stateSpread("equipo", st.equipo))
  else
    push({
      chapter: "equipo",
      left: leaf("equipo", "equipo"),
      right: leaf("fichaMon", "equipo"),
      ficha: true,
    })

  // medallas — the gym circuits, `circ` circuits per leaf, a ficha facing each
  if (st.medallas !== "ok") push(stateSpread("medallas", st.medallas))
  else {
    packSellos(
      view.circuits.map((c) => ({ key: c.name, ids: c.ids })),
      mode,
      false,
    ).forEach((groups, i) => {
      push({
        chapter: "medallas",
        left: leaf("sellos", "medallas", { groups, ids: groups.flatMap((g) => g.ids), first: i === 0 }),
        right: leaf("ficha", "medallas"),
        ficha: true,
      })
    })
  }

  // competiciones — leagues and the Frente de Batalla, larger seals
  if (st.competiciones !== "ok") push(stateSpread("competiciones", st.competiciones))
  else {
    const groups = [
      { key: "ligas", ids: view.ligas },
      { key: "frente", ids: view.frente },
    ]
    packSellos(groups, mode, true).forEach((page, i) => {
      push({
        chapter: "competiciones",
        left: leaf("sellos", "competiciones", {
          groups: page,
          ids: page.flatMap((g) => g.ids),
          first: i === 0,
          large: true,
        }),
        right: leaf("ficha", "competiciones"),
        ficha: true,
      })
    })
  }

  // temporada — the seal and the figures, then the battles facing the ranking. No season, or no
  // battle yet, is its own state (the ranking still faces it when there is one to show); a payload
  // without a battles/ranking LIST keeps the seal and figures and turns the rest into the error state.
  if (st.temporada === "empty") {
    push({
      chapter: "temporada",
      left: leaf("estado", "temporada", { status: "empty" }),
      right: view.ranking ? leaf("tabla", "temporada") : leaf("vacia", "temporada", { mute: true }),
      ficha: false,
    })
  } else if (st.temporada !== "ok") push(stateSpread("temporada", st.temporada))
  else {
    push({
      chapter: "temporada",
      left: leaf("temporadaSello", "temporada"),
      right: leaf("cifras", "temporada"),
      ficha: false,
    })
    if (view.battles === null || view.ranking === null) push(stateSpread("temporada", "error"))
    else {
      const pages = chunk(view.battles, n.combates)
      const mk = (idx: number): Leaf =>
        pages[idx] === undefined
          ? leaf("vacia", "temporada")
          : leaf("combates", "temporada", {
              ids: pages[idx],
              first: idx === 0,
              from: idx * n.combates + 1,
              total: view.battles?.length ?? 0,
            })
      push({
        chapter: "temporada",
        left: mk(0),
        right: view.ranking > 0 ? leaf("tabla", "temporada") : leaf("vacia", "temporada"),
        ficha: false,
      })
      for (let i = 1; i < pages.length; i += 2) {
        push({ chapter: "temporada", left: mk(i), right: mk(i + 1), ficha: false })
      }
    }
  }

  // logros — summary + highlights, then the list leaves with a ficha facing each
  if (st.logros !== "ok") push(stateSpread("logros", st.logros))
  else {
    push({
      chapter: "logros",
      left: leaf("resumen", "logros"),
      right: leaf("destacados", "logros"),
      ficha: false,
    })
    packLogros(view.logros, n.logros).forEach((page, i) => {
      push({
        chapter: "logros",
        left: leaf("lista", "logros", { ids: page.map((l) => l.id), first: i === 0 }),
        right: leaf("ficha", "logros"),
        ficha: true,
      })
    })
  }

  // bitacora — every stamp, `sellos` per leaf, two leaves per spread. A visitor never gets the taxi
  // visas (the StarBank is the holder's alone): the stamps are followed by ONE sealed leaf, and a
  // book with no stamps shows the empty state facing it.
  const sealed = (): Leaf => leaf("estado", "bitacora", { status: "sealed" })
  if (st.bitacora !== "ok") push(stateSpread("bitacora", st.bitacora))
  else if (view.stamps.length === 0) {
    if (view.visitor) {
      push({
        chapter: "bitacora",
        left: leaf("estado", "bitacora", { status: "empty" }),
        right: sealed(),
        ficha: false,
      })
    } else push(stateSpread("bitacora", "empty"))
  } else {
    const pages: (string[] | null)[] = chunk(view.stamps, n.sellos)
    if (view.visitor) pages.push(null)
    for (let i = 0; i < pages.length; i += 2) {
      const mk = (idx: number): Leaf => {
        const page = pages[idx]
        if (page === undefined) return leaf("vacia", "bitacora")
        if (page === null) return sealed()
        return leaf("visados", "bitacora", {
          ids: page,
          first: idx === 0,
          from: idx * n.sellos + 1,
          total: view.stamps.length,
        })
      }
      push({ chapter: "bitacora", left: mk(i), right: mk(i + 1), ficha: false })
    }
  }

  // cronica — the timeline, `cronica` entries per leaf, two leaves per spread
  if (st.cronica !== "ok") push(stateSpread("cronica", st.cronica))
  else if (view.milestones.length === 0) push(stateSpread("cronica", "empty"))
  else {
    const pages = chunk(view.milestones, n.cronica)
    for (let i = 0; i < pages.length; i += 2) {
      const mk = (idx: number): Leaf =>
        pages[idx] === undefined
          ? leaf("vacia", "cronica")
          : leaf("cronica", "cronica", {
              ids: pages[idx],
              first: idx === 0,
              from: idx * n.cronica + 1,
              total: view.milestones.length,
            })
      push({ chapter: "cronica", left: mk(i), right: mk(i + 1), ficha: false })
    }
  }

  // The back cover sits alone on the last LEFT leaf.
  push({ chapter: "back", left: leaf("back", "back"), right: null, ficha: false })
  return spreads
}

// ── Positions ───────────────────────────────────────────────────────────────

/** One turnable position: a whole spread on a desk, one leaf on a phone. */
export interface Position {
  /** Index into the spreads. */
  spread: number
  chapter: SpreadKey
  leaves: Leaf[]
  /** Phone only: which side of the spread this leaf was. */
  side?: "l" | "r"
}

/**
 * Flatten the spreads into positions. On a desk every spread is one position. On a phone every
 * leaf is its own, except the right leaves nobody reads alone: a ficha (it becomes a sheet), an
 * empty page and a skeleton twin.
 */
export function positionsOf(spreads: readonly Spread[], phone: boolean): Position[] {
  const out: Position[] = []
  spreads.forEach((s, spread) => {
    if (!phone) {
      out.push({ spread, chapter: s.chapter, leaves: [s.left, s.right].filter((l): l is Leaf => !!l) })
      return
    }
    if (s.left) out.push({ spread, chapter: s.chapter, leaves: [s.left], side: "l" })
    if (s.right && !s.ficha && s.right.kind !== "vacia" && s.right.kind !== "carga") {
      out.push({ spread, chapter: s.chapter, leaves: [s.right], side: "r" })
    }
  })
  return out
}

/** The first position of a chapter, or 0 when the book has none (the cover). */
export function firstPositionOf(positions: readonly Position[], chapter: SpreadKey): number {
  const i = positions.findIndex((p) => p.chapter === chapter)
  return i < 0 ? 0 : i
}

function holds(leaf: Leaf, id: string): boolean {
  return !!leaf.ids?.includes(id) || !!leaf.groups?.some((g) => g.ids.includes(id))
}

/**
 * The first position whose leaves hold item `id` (an achievement, a stamp, a milestone), or -1.
 * An achievement can sit in two chapters (a gym is in Medallas AND in the Logros list), so
 * pass `chapter` to say which one you mean.
 */
export function positionWithItem(positions: readonly Position[], id: string, chapter?: SpreadKey): number {
  return positions.findIndex((p) => (!chapter || p.chapter === chapter) && p.leaves.some((l) => holds(l, id)))
}

export interface Readout {
  chapter: SpreadKey
  /** 1-based position within the chapter. */
  n: number
  /** Positions in the chapter. */
  m: number
}

/** What the bar reads at position `at`: «Capítulo · n de m». The covers read n = m = 1. */
export function readout(positions: readonly Position[], at: number): Readout {
  const here = positions[Math.max(0, Math.min(positions.length - 1, at))]
  if (!here) return { chapter: "cover", n: 1, m: 1 }
  let n = 0
  let m = 0
  positions.forEach((p, i) => {
    if (p.chapter !== here.chapter) return
    m++
    if (i <= at) n++
  })
  return { chapter: here.chapter, n, m }
}
