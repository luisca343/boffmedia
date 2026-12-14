/**
 * The dig round as a pure engine: no React, no noise-map import, no Math.random.
 * The heightmap and the rng are injected, so every rule below is testable with a seeded rng.
 *
 * Wall: COLS x ROWS cells, row-major (index = y * COLS + x), each holding 0-6 rock layers.
 * A strike removes layers around the clicked cell and fills the collapse meter.
 */

export const COLS = 18
export const ROWS = 10
export const CELLS = COLS * ROWS
export const METER_MAX = 50
/** The meter turns amber at WARN and red at BAD. */
export const WARN = 33
export const BAD = 43
export const MAX_LAYERS = 6
export const MIN_ITEMS = 3
export const MAX_ITEMS = 5

export type Rng = () => number
export type Tool = "pick" | "hammer"

/** The part of a server reward row the engine needs (structurally satisfied by `MineReward`). */
export interface RoundReward {
  id: number
  value: number
  width: number
  height: number
}

export interface RoundItem {
  /** The reward id (sent back on endgame). */
  id: number
  /** The table value, never a client number. */
  value: number
  x: number
  y: number
  w: number
  h: number
  found: boolean
  /** 1-based position in which it was found; 0 until found. */
  order: number
}

export type RoundPhase = "idle" | "rotate-wait" | "starting" | "play" | "end"
export type RoundEnd = "clear" | "collapse" | "quit"
export type SaveStatus = "idle" | "saving" | "saved" | "save-error"

export interface RoundState {
  phase: RoundPhase
  cells: number[]
  items: RoundItem[]
  /** Collapse meter, 0..METER_MAX. */
  meter: number
  tool: Tool
  nFound: number
  end: RoundEnd | null
  /** Cell indexes touched by the latest strike (drives the hit flash). */
  hits: number[]
  /** Counts strikes; lets the flash restart on every one. */
  tick: number
  /** Reward ids found by the latest strike (drives the toast). Empty when none. */
  lastFound: number[]
  save: SaveStatus
}

// ───────────────────────── wall ─────────────────────────

/** Heightmap values (0-1) to layer counts 1-6, thresholds as the original game. */
export function buildStrata(heightmap: ArrayLike<number>): number[] {
  const cells: number[] = []
  for (let i = 0; i < CELLS; i += 1) {
    const v = heightmap[i] ?? 0
    cells.push(v > 0.75 ? 6 : v > 0.5 ? 5 : v > 0.3 ? 4 : v > 0.15 ? 3 : v > 0.01 ? 2 : 1)
  }
  return cells
}

/**
 * 3-5 DISTINCT rewards, each draw weighted by `value` and removed from the pool.
 * `count` is for tests; the game omits it and lets the rng decide.
 */
export function pickItems<T extends RoundReward>(rewards: readonly T[], rng: Rng, count?: number): T[] {
  const want = count ?? MIN_ITEMS + Math.floor(rng() * (MAX_ITEMS - MIN_ITEMS + 1))
  const pool = rewards.filter((r) => r.width >= 1 && r.height >= 1 && r.width <= COLS && r.height <= ROWS)
  const picked: T[] = []
  while (picked.length < want && pool.length > 0) {
    const total = pool.reduce((sum, r) => sum + Math.max(r.value, 1), 0)
    let roll = rng() * total
    let k = 0
    while (k < pool.length - 1 && roll >= Math.max(pool[k].value, 1)) {
      roll -= Math.max(pool[k].value, 1)
      k += 1
    }
    picked.push(pool.splice(k, 1)[0])
  }
  return picked
}

function overlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

function toItem(r: RoundReward, x: number, y: number): RoundItem {
  return { id: r.id, value: r.value, x, y, w: r.width, h: r.height, found: false, order: 0 }
}

const PLACE_ATTEMPTS = 60

/**
 * Places every picked reward without overlap. x in [0, COLS-w], y in [0, ROWS-h] (the last row and
 * column are reachable). A failed attempt restarts the WHOLE generation; after PLACE_ATTEMPTS a
 * deterministic first-fit scan finishes the job, so the result is never short of the pick.
 */
export function placeItems(picked: readonly RoundReward[], rng: Rng): RoundItem[] {
  for (let attempt = 0; attempt < PLACE_ATTEMPTS; attempt += 1) {
    const placed: RoundItem[] = []
    let ok = true
    for (const r of picked) {
      const x = Math.floor(rng() * (COLS - r.width + 1))
      const y = Math.floor(rng() * (ROWS - r.height + 1))
      const cand = toItem(r, x, y)
      if (placed.some((o) => overlaps(cand, o))) {
        ok = false
        break
      }
      placed.push(cand)
    }
    if (ok) return placed
  }
  // Fallback: biggest first, first free spot in scan order.
  const placed: RoundItem[] = []
  const bySize = [...picked].sort((a, b) => b.width * b.height - a.width * a.height)
  for (const r of bySize) {
    let spot: RoundItem | null = null
    for (let y = 0; y <= ROWS - r.height && !spot; y += 1) {
      for (let x = 0; x <= COLS - r.width && !spot; x += 1) {
        const cand = toItem(r, x, y)
        if (!placed.some((o) => overlaps(cand, o))) spot = cand
      }
    }
    if (spot) placed.push(spot)
  }
  return placed
}

/** A whole wall: strata from the heightmap and 3-5 placed items. */
export function createWall(rewards: readonly RoundReward[], heightmap: ArrayLike<number>, rng: Rng) {
  return { cells: buildStrata(heightmap), items: placeItems(pickItems(rewards, rng), rng) }
}

// ───────────────────────── strikes ─────────────────────────

/** 1 = centre, 2 = orthogonal, 3 = diagonal (hammer only). */
export type AimLevel = 1 | 2 | 3
export interface AimCell {
  index: number
  level: AimLevel
}

/** The cells a strike at `idx` would touch with `tool`, for the hover tint. */
export function aimCells(idx: number, tool: Tool): AimCell[] {
  const x = idx % COLS
  const y = Math.floor(idx / COLS)
  const out: AimCell[] = []
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx
      const ny = y + dy
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue
      const index = ny * COLS + nx
      if (dx === 0 && dy === 0) out.push({ index, level: 1 })
      else if (dx !== 0 && dy !== 0) {
        if (tool === "hammer") out.push({ index, level: 3 })
      } else out.push({ index, level: 2 })
    }
  }
  return out
}

function layersRemoved(level: AimLevel, tool: Tool): number {
  if (level === 1) return 2
  if (level === 2) return tool === "hammer" ? 2 : 1
  return 1 // diagonal: the hammer only
}

export interface StrikeInput {
  cells: readonly number[]
  items: readonly RoundItem[]
  meter: number
  nFound: number
}

export interface StrikeResult {
  cells: number[]
  items: RoundItem[]
  meter: number
  nFound: number
  hits: number[]
  /** Reward ids found by THIS strike, in the order they were found. */
  found: number[]
}

/** One strike. Pure: the input is not mutated. */
export function strike(state: StrikeInput, idx: number, tool: Tool): StrikeResult {
  const cells = [...state.cells]
  const hits: number[] = []
  for (const a of aimCells(idx, tool)) {
    cells[a.index] = Math.max(0, cells[a.index] - layersRemoved(a.level, tool))
    hits.push(a.index)
  }
  const meter = Math.min(METER_MAX, state.meter + (tool === "hammer" ? 2 : 1))

  let nFound = state.nFound
  const found: number[] = []
  const items = state.items.map((it) => {
    if (it.found) return it
    for (let yy = it.y; yy < it.y + it.h; yy += 1) {
      for (let xx = it.x; xx < it.x + it.w; xx += 1) {
        if (cells[yy * COLS + xx] > 0) return it
      }
    }
    nFound += 1
    found.push(it.id)
    return { ...it, found: true, order: nFound }
  })
  return { cells, items, meter, nFound, hits, found }
}

/** Clearing the wall wins over a collapse in the same strike. */
export function resolveEnd(state: Pick<RoundState, "items" | "meter">): "clear" | "collapse" | null {
  if (state.items.length > 0 && state.items.every((it) => it.found)) return "clear"
  if (state.meter >= METER_MAX) return "collapse"
  return null
}

/** What goes to POST /mine/endgame: each found reward once, with its TABLE value. */
export function haulPayload(state: Pick<RoundState, "items">): { id: number; value: number }[] {
  const seen = new Set<number>()
  const out: { id: number; value: number }[] = []
  for (const it of state.items) {
    if (!it.found || seen.has(it.id)) continue
    seen.add(it.id)
    out.push({ id: it.id, value: it.value })
  }
  return out
}

// ───────────────────────── reducer ─────────────────────────

export type RoundAction =
  | { type: "reset" }
  /** Landscape is not available yet: nothing is spent while waiting. */
  | { type: "wait" }
  /** The play call is about to be (or is being) made. */
  | { type: "begin" }
  /** The play call was refused or failed: back to idle, no wall. */
  | { type: "abort" }
  /** The play call succeeded: the wall is ready. */
  | { type: "loaded"; cells: number[]; items: RoundItem[] }
  | { type: "tool"; tool: Tool }
  | { type: "strike"; idx: number }
  | { type: "quit" }
  | { type: "saving" }
  | { type: "saved" }
  | { type: "saveError" }

export function initialRound(): RoundState {
  return {
    phase: "idle",
    cells: [],
    items: [],
    meter: 0,
    tool: "pick",
    nFound: 0,
    end: null,
    hits: [],
    tick: 0,
    lastFound: [],
    save: "idle",
  }
}

function endRound(state: RoundState, end: RoundEnd): RoundState {
  return {
    ...state,
    phase: "end",
    end,
    hits: [],
    // Nothing found = nothing to save: no call, no "unsaved" state (RF-46).
    save: state.nFound === 0 ? "saved" : "idle",
  }
}

/** True when a save call may start now: the round is over, has finds, and is not saved or in flight. */
export function canSave(state: RoundState): boolean {
  return state.phase === "end" && (state.save === "idle" || state.save === "save-error") && state.nFound > 0
}

export function roundReducer(state: RoundState, action: RoundAction): RoundState {
  switch (action.type) {
    case "reset":
      return initialRound()
    case "wait":
      return state.phase === "idle" ? { ...state, phase: "rotate-wait" } : state
    case "begin":
      return state.phase === "idle" || state.phase === "rotate-wait" ? { ...initialRound(), phase: "starting" } : state
    case "abort":
      return state.phase === "starting" || state.phase === "rotate-wait" ? initialRound() : state
    case "loaded":
      return state.phase === "starting"
        ? { ...initialRound(), phase: "play", cells: action.cells, items: action.items }
        : state
    case "tool":
      return state.phase === "play" ? { ...state, tool: action.tool } : state
    case "strike": {
      if (state.phase !== "play" || action.idx < 0 || action.idx >= CELLS) return state
      const r = strike(state, action.idx, state.tool)
      const next: RoundState = {
        ...state,
        cells: r.cells,
        items: r.items,
        meter: r.meter,
        nFound: r.nFound,
        hits: r.hits,
        tick: state.tick + 1,
        lastFound: r.found,
      }
      const end = resolveEnd(next)
      return end ? endRound(next, end) : next
    }
    case "quit":
      return state.phase === "play" ? endRound({ ...state, lastFound: [] }, "quit") : state
    case "saving":
      return canSave(state) ? { ...state, save: "saving" } : state
    case "saved":
      return state.phase === "end" && state.save === "saving" ? { ...state, save: "saved" } : state
    case "saveError":
      return state.phase === "end" && state.save === "saving" ? { ...state, save: "save-error" } : state
    default:
      return state
  }
}
