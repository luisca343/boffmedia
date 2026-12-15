import type { RetoStatus, SquirdleFin, SquirdleSave } from "../../_utils/retoStore"
import { pickDaily } from "../../_utils/seed"
import type { WordlePokemon } from "../_hooks/useGetWordlePokemon"
import { MAX_GUESSES, checkType, type TypeStatus } from "./compare"

/**
 * The Squirdle rules as pure functions: no React, no clock, no storage. The hook feeds
 * them the pool and the store, and acts on the `reto` and `mark` a result asks for. A
 * Práctica round (`practice`) never asks for either: it cannot touch the reto or the
 * mark (OA6).
 */

/** What a round needs to know. `target` and `guesses` are raw ids ("charizard_base"). */
export interface SquirdleState {
  target: string
  guesses: string[]
  fin: SquirdleFin | null
  practice: boolean
}

export type GuessOutcome = "invalid" | "repeated" | "partial-fill" | "added" | "won" | "lost"

export interface GuessResult {
  outcome: GuessOutcome
  state: SquirdleState
  /** `partial-fill`: the name to put in the field (the player has not guessed yet). */
  fill?: string
  /** The reto this guess settles; never set in Práctica. */
  reto?: RetoStatus
  /** The attempt count to offer as a mark (a win in the daily only). */
  mark?: number
}

type Named = Pick<WordlePokemon, "name" | "transName">

/** What the player reads and types: the translated name, the raw id as a fallback. */
export const labelOf = (p: Named) => p.transName ?? p.name

/** Lower case, no accents, trimmed: how names are compared. */
export function normalise(text: string): string {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim()
}

/** Code-unit order, never a locale compare: every browser must sort the pool the same way. */
export function sortPool<T extends { name: string }>(list: readonly T[]): T[] {
  return [...list].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
}

/** Today's creature from a pool already sorted by `sortPool`. */
export function dailyTarget<T extends { name: string }>(pool: readonly T[], day: string): T | null {
  return pool.length === 0 ? null : pool[pickDaily(day, "squirdle", pool.length)]
}

/** A random creature other than the current one. `random` is injected: Práctica only. */
export function practiceTarget<T extends { name: string }>(
  pool: readonly T[],
  currentName: string | null,
  random: () => number,
): T | null {
  const options = pool.filter((p) => p.name !== currentName)
  const list = options.length > 0 ? options : pool
  return list.length === 0 ? null : list[Math.min(list.length - 1, Math.floor(random() * list.length))]
}

/**
 * The listbox: after two letters, the names that contain what was typed, those that
 * start with it first, then alphabetical; at most six. A field that already holds one
 * exact name needs no list.
 */
export function suggest<T extends Named>(pool: readonly T[], query: string, limit = 6): T[] {
  const q = normalise(query)
  if (q.length < 2) return []
  const hits = pool.filter((p) => normalise(labelOf(p)).includes(q))
  if (hits.length === 1 && normalise(labelOf(hits[0])) === q) return []
  return hits
    .sort((a, b) => {
      const byStart = Number(normalise(labelOf(b)).startsWith(q)) - Number(normalise(labelOf(a)).startsWith(q))
      return byStart || labelOf(a).localeCompare(labelOf(b))
    })
    .slice(0, limit)
}

const derivedFin = (guesses: string[], target: string): SquirdleFin | null =>
  guesses.includes(target) ? "won" : guesses.length >= MAX_GUESSES ? "lost" : null

/**
 * A round from what was saved earlier today. The end state is worked out from the
 * guesses themselves; names the pool no longer knows are dropped, and nothing after the
 * winning guess is kept.
 */
export function restoreState(
  target: string,
  saved: SquirdleSave | null,
  pool: readonly Pick<WordlePokemon, "name">[],
): SquirdleState {
  const known = new Set(pool.map((p) => p.name))
  const guesses: string[] = []
  for (const name of saved?.guesses ?? []) {
    if (!known.has(name) || guesses.includes(name) || guesses.length >= MAX_GUESSES) continue
    guesses.push(name)
    if (name === target) break
  }
  return { target, guesses, fin: derivedFin(guesses, target), practice: false }
}

export const newDaily = (target: string): SquirdleState => ({ target, guesses: [], fin: null, practice: false })

export const newPractice = (target: string): SquirdleState => ({ target, guesses: [], fin: null, practice: true })

/**
 * One press of Probar. The field's text is looked up by name:
 *  - not a name and nothing to complete: `invalid`;
 *  - not a name but the list has matches: `partial-fill`, the highlighted match goes into
 *    the field and nothing is guessed;
 *  - a name already tried: `repeated`;
 *  - otherwise the guess is added, ending the round on the target (`won`) or on the
 *    seventh miss (`lost`). In the daily only, that end settles the reto, and a win offers
 *    its attempt count as a mark.
 * A round that has ended ignores the call (the field is gone from the screen).
 */
export function submitGuess<T extends Named>(
  state: SquirdleState,
  query: string,
  pool: readonly T[],
  highlight = 0,
): GuessResult {
  if (state.fin) return { outcome: "invalid", state }

  const exact = pool.find((p) => normalise(labelOf(p)) === normalise(query))
  if (!exact) {
    const options = suggest(pool, query)
    if (options.length === 0) return { outcome: "invalid", state }
    return { outcome: "partial-fill", state, fill: labelOf(options[Math.min(highlight, options.length - 1)]) }
  }
  if (state.guesses.includes(exact.name)) return { outcome: "repeated", state }

  const guesses = [...state.guesses, exact.name]
  if (exact.name === state.target) {
    return {
      outcome: "won",
      state: { ...state, guesses, fin: "won" },
      ...(state.practice ? {} : { reto: "resuelto" as const, mark: guesses.length }),
    }
  }
  if (guesses.length >= MAX_GUESSES) {
    return {
      outcome: "lost",
      state: { ...state, guesses, fin: "lost" },
      ...(state.practice ? {} : { reto: "fallado" as const }),
    }
  }
  return { outcome: "added", state: { ...state, guesses } }
}

const STRENGTH: Record<TypeStatus, number> = { possible: 0, incorrect: 1, present: 2, correct: 3 }

/** What every guess so far has shown about each type; the strongest finding stays. */
export function typeStatuses(
  types: readonly string[],
  guesses: readonly WordlePokemon[],
  target: WordlePokemon | null,
): Record<string, TypeStatus> {
  const out: Record<string, TypeStatus> = Object.fromEntries(types.map((t) => [t, "possible" as TypeStatus]))
  const note = (type: string | undefined, status: TypeStatus) => {
    if (!type) return
    if (STRENGTH[status] >= STRENGTH[out[type] ?? "possible"]) out[type] = status
  }
  for (const guess of guesses) {
    note(guess.type1, checkType(guess.type1, 1, target))
    note(guess.type2, checkType(guess.type2, 2, target))
  }
  return out
}
