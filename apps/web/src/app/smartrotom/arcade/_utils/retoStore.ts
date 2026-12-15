/**
 * The local reto store: what a game remembers in THIS browser, nothing on the account.
 * Retos (did you solve today's), marks (your best per game) and the day's Squirdle
 * attempts, one JSON value per concern, each keyed by the player's uuid so two players on
 * one browser never mix.
 *
 *   smartrotom.arcade.retos.<uuid>    { v:1, day, games: { squirdle: "resuelto" | "fallado", … } }
 *   smartrotom.arcade.marks.<uuid>    { v:1, squirdle?: { attempts }, voltorb?: { bank, level }, … }
 *   smartrotom.arcade.squirdle.<uuid> { v:1, day, guesses: string[], fin: "won" | "lost" | null }
 *   smartrotom.arcade.voltorb.<uuid>  { v:1, run, cells }  the run in progress: level, bank, round, board, memo marks
 *
 * The module is pure: `Storage` is injected, and it never throws. Blocked, full or corrupt
 * storage reads as "nothing saved" and a failed write is ignored. No uuid means signed out:
 * reads are empty and writes do nothing. Práctica boards never get here (OA6): the games
 * simply do not call the writers.
 */

export type RetoGame = "squirdle" | "voltorb" | "typedoku" | "puzle"
export type RetoStatus = "resuelto" | "fallado"
export type SquirdleFin = "won" | "lost"

export interface Retos {
  v: 1
  day: string
  games: Partial<Record<RetoGame, RetoStatus>>
}

export interface Marks {
  v: 1
  squirdle?: { attempts: number }
  voltorb?: { bank: number; level: number }
  typedoku?: { ms: number }
  puzle?: { moves: number }
}

/** A mark a game is offering, tagged with its game. */
export type MarkCandidate =
  | { game: "squirdle"; attempts: number }
  | { game: "voltorb"; bank: number; level: number }
  | { game: "typedoku"; ms: number }
  | { game: "puzle"; moves: number }

export interface SquirdleSave {
  v: 1
  day: string
  guesses: string[]
  fin: SquirdleFin | null
}

export type VoltorbRunStatus = "playing" | "lost" | "cleared"

/** The run Gira Voltorb keeps between visits (OA5): the reducer's state, field by field. */
export interface VoltorbRunSave {
  level: number
  banked: number
  round: number
  flips: number
  winStreak: number
  status: VoltorbRunStatus
  lostCoins: number
  deal: number
}

/** One card of the saved board: its value (0 = bomb), whether it is face up, the memo marks on it. */
export interface VoltorbCellSave {
  v: number
  up: boolean
  mk: number[]
}

export interface VoltorbSave {
  v: 1
  run: VoltorbRunSave
  /** 25 cards, row by row. */
  cells: VoltorbCellSave[]
}

/** The slice of `Storage` the store needs. */
export type StoreLike = Pick<Storage, "getItem" | "setItem">

export type StoreKind = "retos" | "marks" | "squirdle" | "voltorb"

export const MAX_SQUIRDLE_GUESSES = 7

export const storeKey = (kind: StoreKind, uuid: string) => `smartrotom.arcade.${kind}.${uuid}`

const GAMES: readonly RetoGame[] = ["squirdle", "voltorb", "typedoku", "puzle"]

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isInt = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max

const isDayKey = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)

function parseJson(raw: string | null): unknown {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

// ── Parse: raw string → a value that passed the shape check, or "nothing saved" ──────────

export const emptyRetos = (day: string): Retos => ({ v: 1, day, games: {} })

/** Yesterday's retos are not history: another day reads as an empty board. */
export function parseRetos(raw: string | null, day: string): Retos {
  const data = parseJson(raw)
  if (!isRecord(data) || data.v !== 1 || data.day !== day || !isRecord(data.games)) return emptyRetos(day)
  const games: Retos["games"] = {}
  for (const game of GAMES) {
    const status = data.games[game]
    if (status === "resuelto" || status === "fallado") games[game] = status
  }
  return { v: 1, day, games }
}

export function parseMarks(raw: string | null): Marks {
  const data = parseJson(raw)
  const marks: Marks = { v: 1 }
  if (!isRecord(data) || data.v !== 1) return marks
  const sq = data.squirdle
  if (isRecord(sq) && isInt(sq.attempts, 1, MAX_SQUIRDLE_GUESSES)) marks.squirdle = { attempts: sq.attempts }
  const vt = data.voltorb
  if (isRecord(vt) && isInt(vt.bank, 1) && isInt(vt.level, 1, 8)) marks.voltorb = { bank: vt.bank, level: vt.level }
  const td = data.typedoku
  if (isRecord(td) && isInt(td.ms, 1)) marks.typedoku = { ms: td.ms }
  const pz = data.puzle
  if (isRecord(pz) && isInt(pz.moves, 1)) marks.puzle = { moves: pz.moves }
  return marks
}

/** Today's saved attempts, or `null` for another day, a bad shape, or nothing saved. */
export function parseSquirdle(raw: string | null, day: string): SquirdleSave | null {
  const data = parseJson(raw)
  if (!isRecord(data) || data.v !== 1 || data.day !== day || !isDayKey(data.day)) return null
  const { guesses, fin } = data
  if (!Array.isArray(guesses) || guesses.length > MAX_SQUIRDLE_GUESSES) return null
  if (!guesses.every((g) => typeof g === "string" && g.length > 0 && g.length < 80)) return null
  if (fin !== null && fin !== "won" && fin !== "lost") return null
  return { v: 1, day, guesses: guesses as string[], fin }
}

const VOLTORB_CELLS = 25

/** The saved run, or `null` for nothing saved or a shape that does not add up. */
export function parseVoltorb(raw: string | null): VoltorbSave | null {
  const data = parseJson(raw)
  if (!isRecord(data) || data.v !== 1 || !isRecord(data.run) || !Array.isArray(data.cells)) return null
  const run = data.run
  const { status } = run
  if (status !== "playing" && status !== "lost" && status !== "cleared") return null
  if (
    !isInt(run.level, 1, 8) ||
    !isInt(run.banked, 0) ||
    !isInt(run.round, 0) ||
    !isInt(run.flips, 0, VOLTORB_CELLS) ||
    !isInt(run.winStreak, 0) ||
    !isInt(run.lostCoins, 0) ||
    !isInt(run.deal, 0)
  ) {
    return null
  }
  if (data.cells.length !== VOLTORB_CELLS) return null
  const cells: VoltorbCellSave[] = []
  for (const cell of data.cells) {
    if (!isRecord(cell) || !isInt(cell.v, 0, 3) || typeof cell.up !== "boolean" || !Array.isArray(cell.mk)) return null
    if (cell.mk.length > 4 || !cell.mk.every((m) => isInt(m, 0, 3)) || new Set(cell.mk).size !== cell.mk.length) return null
    cells.push({ v: cell.v, up: cell.up, mk: cell.mk as number[] })
  }
  return {
    v: 1,
    run: {
      level: run.level,
      banked: run.banked,
      round: run.round,
      flips: run.flips,
      winStreak: run.winStreak,
      status,
      lostCoins: run.lostCoins,
      deal: run.deal,
    },
    cells,
  }
}

// ── Safe access ──────────────────────────────────────────────────────────────────────────

export function safeGet(storage: StoreLike | null | undefined, key: string): string | null {
  try {
    return storage ? storage.getItem(key) : null
  } catch {
    return null
  }
}

/** `false` when the write failed (blocked, quota) or there was nowhere to write. */
export function safeSet(storage: StoreLike | null | undefined, key: string, value: string): boolean {
  try {
    if (!storage) return false
    storage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

// ── Read ─────────────────────────────────────────────────────────────────────────────────

export function readRetos(storage: StoreLike | null | undefined, uuid: string | null, day: string): Retos {
  return parseRetos(uuid ? safeGet(storage, storeKey("retos", uuid)) : null, day)
}

export function readMarks(storage: StoreLike | null | undefined, uuid: string | null): Marks {
  return parseMarks(uuid ? safeGet(storage, storeKey("marks", uuid)) : null)
}

export function readSquirdle(storage: StoreLike | null | undefined, uuid: string | null, day: string): SquirdleSave | null {
  return parseSquirdle(uuid ? safeGet(storage, storeKey("squirdle", uuid)) : null, day)
}

export function readVoltorb(storage: StoreLike | null | undefined, uuid: string | null): VoltorbSave | null {
  return parseVoltorb(uuid ? safeGet(storage, storeKey("voltorb", uuid)) : null)
}

// ── Write ────────────────────────────────────────────────────────────────────────────────

/** Records the day's outcome for a game. A solved reto is never turned back into a failed one. */
export function writeReto(
  storage: StoreLike | null | undefined,
  uuid: string | null,
  day: string,
  game: RetoGame,
  status: RetoStatus,
): boolean {
  if (!uuid) return false
  const current = readRetos(storage, uuid, day)
  if (current.games[game] === "resuelto") return false
  const next: Retos = { v: 1, day, games: { ...current.games, [game]: status } }
  return safeSet(storage, storeKey("retos", uuid), JSON.stringify(next))
}

/** Better = fewer attempts, a higher bank, a lower time, fewer moves. A tie is not better. */
export function isBetterMark(marks: Marks, candidate: MarkCandidate): boolean {
  switch (candidate.game) {
    case "squirdle":
      return !marks.squirdle || candidate.attempts < marks.squirdle.attempts
    case "voltorb":
      return !marks.voltorb || candidate.bank > marks.voltorb.bank
    case "typedoku":
      return !marks.typedoku || candidate.ms < marks.typedoku.ms
    case "puzle":
      return !marks.puzle || candidate.moves < marks.puzle.moves
  }
}

/** Saves the mark only when it beats the stored one. Returns whether it was saved. */
export function writeMark(storage: StoreLike | null | undefined, uuid: string | null, candidate: MarkCandidate): boolean {
  if (!uuid) return false
  const marks = readMarks(storage, uuid)
  if (!isBetterMark(marks, candidate)) return false
  const next: Marks = { ...marks }
  switch (candidate.game) {
    case "squirdle":
      next.squirdle = { attempts: candidate.attempts }
      break
    case "voltorb":
      next.voltorb = { bank: candidate.bank, level: candidate.level }
      break
    case "typedoku":
      next.typedoku = { ms: candidate.ms }
      break
    case "puzle":
      next.puzle = { moves: candidate.moves }
      break
  }
  return safeSet(storage, storeKey("marks", uuid), JSON.stringify(next))
}

export function writeSquirdle(
  storage: StoreLike | null | undefined,
  uuid: string | null,
  day: string,
  guesses: string[],
  fin: SquirdleFin | null,
): boolean {
  if (!uuid) return false
  const save: SquirdleSave = { v: 1, day, guesses, fin }
  return safeSet(storage, storeKey("squirdle", uuid), JSON.stringify(save))
}

/** Saves the run as it stands. Nueva partida and a dismissed board simply save the fresh board over it. */
export function writeVoltorb(storage: StoreLike | null | undefined, uuid: string | null, save: VoltorbSave): boolean {
  if (!uuid) return false
  return safeSet(storage, storeKey("voltorb", uuid), JSON.stringify(save))
}
