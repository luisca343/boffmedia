import type { WordlePokemon } from "../_hooks/useGetWordlePokemon"

/** How a guessed attribute compares to the hidden creature's. */
export type FeedState = "hit" | "near" | "miss"

export interface Feedback {
  state: FeedState
  /** Only on the ordered attributes — where the target's value lies. */
  dir?: "up" | "down"
}

export type TypeSlot = 1 | 2

/** The status a type carries across the whole board, not just one guess. */
export type TypeStatus = "possible" | "incorrect" | "correct" | "present"

export const MAX_GUESSES = 7

/** The attributes the wordle endpoint actually returns. Nothing else is comparable. */
export const ATTRIBUTES = ["gen", "type1", "type2", "height", "weight"] as const

/**
 * A type is a hit in its own slot and "near" in the other one — the game's only
 * two-sided attribute. Numbers are never "near": the endpoint gives an exact
 * height and weight, and a proximity band would leak a hint the game never had.
 */
export function checkType(
  type: string | undefined,
  slot: TypeSlot,
  target: WordlePokemon | null,
): TypeStatus {
  if ((!type && slot === 1) || !target) return "incorrect"
  const currentSlot = `type${slot}` as "type1" | "type2"
  const oppositeSlot = `type${slot === 1 ? 2 : 1}` as "type1" | "type2"

  if (type === target[currentSlot]) return "correct"
  if (type === target[oppositeSlot]) return "present"
  return "incorrect"
}

const TYPE_FEEDBACK: Record<TypeStatus, FeedState> = {
  correct: "hit",
  present: "near",
  incorrect: "miss",
  possible: "miss",
}

export function typeFeedback(
  type: string | undefined,
  slot: TypeSlot,
  target: WordlePokemon | null,
): Feedback {
  return { state: TYPE_FEEDBACK[checkType(type, slot, target)] }
}

export function numberFeedback(value: number, targetValue: number): Feedback {
  if (value === targetValue) return { state: "hit" }
  return { state: "miss", dir: targetValue > value ? "up" : "down" }
}

/** Whether the guess is the hidden creature — the win condition. */
export function isWinner(guess: WordlePokemon, target: WordlePokemon | null) {
  return Boolean(target) && guess.name === target?.name
}

/** What the guesses have proved about how many types the hidden creature has. */
export type TypeCount = "double" | "single" | null

/**
 * One type or two? Settled by the second slot only (a creature with no second type has
 * an empty `type2`, which the endpoint sends as ""):
 *  - double: a guess's second type is the target's second type, or a guess's first type
 *    is the target's second type;
 *  - single: a guess with no second type against a target with none;
 *  - null: nothing the guesses showed settles it yet.
 * Two single-type creatures used to read "double" because "" equals "": the empty slot
 * is not a type, so it never counts as a shared one.
 */
export function typeCount(guesses: readonly WordlePokemon[], target: WordlePokemon | null): TypeCount {
  if (!target) return null
  const targetType2 = target.type2 || undefined
  for (const guess of guesses) {
    const guessType2 = guess.type2 || undefined
    if (targetType2 && (guessType2 === targetType2 || guess.type1 === targetType2)) return "double"
    if (!targetType2 && !guessType2) return "single"
  }
  return null
}
