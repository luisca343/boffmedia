"use client"

import { useTranslations } from "next-intl"
import { useCallback, useEffect, useMemo, useState } from "react"
import { useRetoStore } from "../../_hooks/useRetoStore"
import { MAX_GUESSES, typeCount } from "../_utils/compare"
import {
  newPractice,
  restoreState,
  submitGuess,
  suggest,
  typeStatuses as computeTypeStatuses,
  type SquirdleState,
} from "../_utils/game"
import { pokemonLabel, useGetWordlePokemon, type WordlePokemon } from "./useGetWordlePokemon"

/** Why the last press of Probar did nothing: the two rejections the machine explains. */
export type GuessMessage = "invalid" | "repeated" | null

export type SquirdleStatus = "signedOut" | "loading" | "error" | "ready"

/**
 * The whole game on screen. The rules live in `_utils/game.ts`; this hook feeds them the
 * pool and the local store. The daily round restores today's attempts from the store (a
 * reload cannot restart it), and writes the attempts, the reto and a better mark as the
 * round goes. A Práctica round holds the same state in memory and never writes anything.
 */
export function useSquirdleGame() {
  const tPokedex = useTranslations("pokedex")
  const store = useRetoStore()
  const wordle = useGetWordlePokemon(store.day)
  const { pool, dailyTarget, pickPractice } = wordle

  const [state, setState] = useState<SquirdleState | null>(null)
  const [query, setQuery] = useState("")
  const [highlight, setHighlight] = useState(0)
  const [message, setMessage] = useState<GuessMessage>(null)

  // The daily round starts once: when the browser has said which day it is, the pool
  // is here, and the store has been read.
  const storedSquirdle = store.squirdle
  useEffect(() => {
    if (state || !store.ready || !dailyTarget) return
    setState(restoreState(dailyTarget.name, storedSquirdle, pool))
  }, [state, store.ready, dailyTarget, storedSquirdle, pool])

  const nameOf = useCallback((raw: string | undefined) => pokemonLabel((k) => tPokedex(k as never), raw), [tPokedex])

  const byName = useMemo(() => new Map(pool.map((p) => [p.name, p])), [pool])
  const guesses = useMemo(
    () => (state?.guesses ?? []).map((n) => byName.get(n)).filter((p): p is WordlePokemon => Boolean(p)),
    [state, byName],
  )
  const target = state ? (byName.get(state.target) ?? null) : null
  const suggestions = useMemo(() => (state?.fin ? [] : suggest(pool, query)), [pool, query, state?.fin])

  const onQueryChange = useCallback((value: string) => {
    setQuery(value)
    setHighlight(0)
    setMessage(null)
  }, [])

  const moveHighlight = useCallback(
    (step: 1 | -1) => {
      if (suggestions.length === 0) return
      setHighlight((h) => (h + step + suggestions.length) % suggestions.length)
    },
    [suggestions.length],
  )

  const pick = useCallback((pokemon: WordlePokemon) => {
    setQuery(pokemon.transName ?? pokemon.name)
    setHighlight(0)
    setMessage(null)
  }, [])

  const clear = useCallback(() => {
    setQuery("")
    setHighlight(0)
    setMessage(null)
  }, [])

  const submit = useCallback(() => {
    if (!state || state.fin) return
    const result = submitGuess(state, query, pool, highlight)
    switch (result.outcome) {
      case "invalid":
      case "repeated":
        setMessage(result.outcome)
        return
      case "partial-fill":
        setQuery(result.fill ?? "")
        setHighlight(0)
        setMessage(null)
        return
      default:
        break
    }
    setState(result.state)
    setQuery("")
    setHighlight(0)
    setMessage(null)
    // Práctica never reaches the store: it asks for no reto and no mark, and is not saved.
    if (!result.state.practice) {
      store.saveSquirdle(result.state.guesses, result.state.fin)
      if (result.reto) store.setReto("squirdle", result.reto)
      if (result.mark) store.setMark({ game: "squirdle", attempts: result.mark })
    }
  }, [state, query, pool, highlight, store])

  /** After the daily is over: a random different creature that changes neither mark nor reto. */
  const playPractice = useCallback(() => {
    const next = pickPractice(state?.target ?? null)
    if (!next) return
    setState(newPractice(next.name))
    clear()
  }, [pickPractice, state?.target, clear])

  const status: SquirdleStatus = !store.uuid
    ? "signedOut"
    : wordle.isError
      ? "error"
      : state && target
        ? "ready"
        : "loading"

  const fin = state?.fin ?? null
  const practice = state?.practice ?? false
  const statuses = useMemo(() => computeTypeStatuses(wordle.allTypes, guesses, target), [wordle.allTypes, guesses, target])
  const count = useMemo(() => typeCount(guesses, target), [guesses, target])

  return {
    status,
    retry: () => void wordle.refetch(),
    day: store.day,
    fin,
    practice,
    guesses,
    target,
    remaining: Math.max(0, MAX_GUESSES - guesses.length),
    query,
    highlight,
    message,
    suggestions,
    nameOf,
    onQueryChange,
    moveHighlight,
    pick,
    clear,
    submit,
    playPractice,
    allTypes: wordle.allTypes,
    typeStatuses: statuses,
    typeCount: count,
    /** The best the player has done at Squirdle in this browser, in attempts. */
    markAttempts: store.mark("squirdle")?.attempts ?? null,
  }
}
