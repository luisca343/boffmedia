"use client"

import { useCallback, useEffect, useReducer, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
// @ts-ignore — no types shipped
import NoiseMap from "noise-map"
import { MinaService } from "@/services/api/smartrotom/minaService"
import { ApiError } from "@/services/http/core"
import { minaKeys, useMinaAccount, useMinaRewards } from "./queries"
import { useEnergyClock } from "./useEnergyClock"
import { useMinaSound } from "./useMinaSound"
import { COLS, ROWS, canSave, createWall, haulPayload, initialRound, roundReducer, type Tool } from "../_utils/round"
import { cancelStart, markStarted, pendingStart, requestStart, setRefusal, type MinaRefusal } from "../_utils/startIntent"

const MENU = "/smartrotom/mina"
const DIG = "/smartrotom/mina/jugar"
const TOAST_MS = 1700

/** Why a round cannot start right now; null when it can. */
export type StartBlock = "loading" | "signedOut" | "unlinked" | "offline" | "failed" | "noEnergy"

/**
 * The single entry for «Jugar», «Jugar una ronda» and the menu's Jugar hint: whether a round can
 * start and, if so, how. Nothing is spent here — the play call happens on the dig screen.
 */
export function useStartRound() {
  const router = useRouter()
  const account = useMinaAccount()
  const clock = useEnergyClock()

  let blocked: StartBlock | null = null
  if (account.state === "loading") blocked = "loading"
  else if (account.state === "signedOut") blocked = "signedOut"
  else if (account.state === "unlinked") blocked = "unlinked"
  else if (account.offline) blocked = "offline"
  else if (clock.error && !clock.query.data) blocked = "failed"
  else if (clock.loading) blocked = "loading"
  else if (clock.energy < 1) blocked = "noEnergy"

  /** Records the intent and goes to the dig screen. Returns false (and does nothing) when blocked. */
  const start = useCallback(() => {
    if (blocked) return false
    requestStart()
    router.push(DIG)
    return true
  }, [blocked, router])

  return { blocked, remainingMs: clock.remainingMs, start }
}

/**
 * The dig screen's controller: the pure reducer plus every side effect — the play call (once per
 * start nonce), the wall, sounds, the find toast, and the save (once, retryable).
 */
export function useRound(opts: { portraitPhone: boolean }) {
  const { portraitPhone } = opts
  const router = useRouter()
  const qc = useQueryClient()
  const account = useMinaAccount()
  const rewards = useMinaRewards()
  const sound = useMinaSound()
  const startRound = useStartRound()

  const [state, dispatch] = useReducer(roundReducer, undefined, initialRound)
  const [nonce, setNonce] = useState<number | null>(null)
  const [toast, setToast] = useState<{ rewardId: number; tick: number } | null>(null)

  const alive = useRef(true)
  const saveInFlight = useRef(false)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  // Mount: a cold load has no intent, so go back to the menu without calling play.
  useEffect(() => {
    const n = pendingStart()
    if (n === null) router.replace(MENU)
    else setNonce(n)
  }, [router])

  const refuse = useCallback(
    (kind: MinaRefusal) => {
      setRefusal(kind)
      void qc.invalidateQueries({ queryKey: ["mina", "energy"] })
      if (alive.current) dispatch({ type: "abort" })
      router.replace(MENU)
    },
    [qc, router],
  )

  // Start: wait for landscape, the session and the reward table; then one play call per nonce.
  useEffect(() => {
    if (nonce === null || pendingStart() !== nonce) return
    if (state.phase !== "idle" && state.phase !== "rotate-wait") return

    if (portraitPhone) {
      if (state.phase === "idle") dispatch({ type: "wait" })
      return
    }
    if (account.state === "loading" || rewards.isPending) return
    if (account.state !== "ready" || !account.uuid || rewards.isError || !rewards.data?.length) {
      markStarted(nonce)
      refuse("failed")
      return
    }

    const uuid = account.uuid
    const table = rewards.data
    markStarted(nonce)
    dispatch({ type: "begin" })

    MinaService.playGame({ uuid })
      .then((res) => {
        const started = res.success && typeof res.data?.idPartida === "number"
        if (!started) {
          const noEnergy = (res.success && typeof (res.data as { error?: unknown } | undefined)?.error === "string") || res.statusCode === 400
          refuse(noEnergy ? "noEnergy" : "failed")
          return
        }
        void qc.invalidateQueries({ queryKey: minaKeys.energy(uuid) })
        if (!alive.current) return
        const heightmap = new NoiseMap.MapGenerator().createMap(COLS, ROWS, { type: "perlin" })
        const wall = createWall(table, heightmap.data, Math.random)
        dispatch({ type: "loaded", cells: wall.cells, items: wall.items })
      })
      .catch(() => refuse("failed"))
  }, [nonce, state.phase, portraitPhone, account.state, account.uuid, rewards.isPending, rewards.isError, rewards.data, refuse, qc])

  // Strike feedback: the found toast and the item sound follow each strike.
  useEffect(() => {
    if (state.tick === 0 || state.lastFound.length === 0) return
    sound.play("item")
    setToast({ rewardId: state.lastFound[state.lastFound.length - 1], tick: state.tick })
    const id = setTimeout(() => setToast((t) => (t && t.tick === state.tick ? null : t)), TOAST_MS)
    return () => clearTimeout(id)
  }, [state.tick])

  useEffect(() => {
    if (state.phase === "end") setToast(null)
  }, [state.phase])

  // Save: once, automatically when the round ends with finds; a failure waits for «Reintentar».
  const save = useCallback(() => {
    if (saveInFlight.current || !account.uuid || !canSave(state)) return
    saveInFlight.current = true
    const uuid = account.uuid
    dispatch({ type: "saving" })
    MinaService.endGame({ uuid, rewards: haulPayload(state) })
      .then(
        () => true,
        // 409: this session's haul is already stored (a retry after a lost answer) — that is saved.
        (e: unknown) => e instanceof ApiError && e.statusCode === 409,
      )
      .then((ok) => {
        saveInFlight.current = false
        if (!ok) {
          if (alive.current) dispatch({ type: "saveError" })
          return
        }
        for (const key of [minaKeys.energy(uuid), minaKeys.unclaimed(uuid), minaKeys.history(uuid), minaKeys.stats(uuid)]) {
          void qc.invalidateQueries({ queryKey: key })
        }
        if (alive.current) dispatch({ type: "saved" })
      })
  }, [account.uuid, qc, state])

  useEffect(() => {
    if (state.phase === "end" && state.save === "idle" && state.nFound > 0) save()
  }, [state.phase, state.save, state.nFound, save])

  const strikeCell = useCallback(
    (idx: number) => {
      if (state.phase !== "play") return
      sound.play(state.tool === "hammer" ? "hammer" : "pick")
      dispatch({ type: "strike", idx })
    },
    [state.phase, state.tool, sound],
  )

  const setTool = useCallback((tool: Tool) => dispatch({ type: "tool", tool }), [])
  const quit = useCallback(() => dispatch({ type: "quit" }), [])

  const retrySave = useCallback(() => {
    if (state.save === "save-error") save()
  }, [state.save, save])

  /** «Volver a jugar»: only once the previous haul is safe and there is energy. */
  const canPlayAgain = state.phase === "end" && state.save === "saved" && startRound.blocked === null
  const again = useCallback(() => {
    if (!canPlayAgain) return false
    dispatch({ type: "reset" })
    setNonce(requestStart())
    return true
  }, [canPlayAgain])

  return {
    state,
    rewards: rewards.data,
    toast,
    strike: strikeCell,
    setTool,
    quit,
    retrySave,
    again,
    canPlayAgain,
    /** The haul is not safe yet: leaving now would lose it. */
    unsaved: state.phase === "end" && (state.save === "save-error" || state.save === "saving"),
    startBlock: startRound.blocked,
    remainingMs: startRound.remainingMs,
    goMenu: () => {
      cancelStart()
      router.push(MENU)
    },
  }
}
