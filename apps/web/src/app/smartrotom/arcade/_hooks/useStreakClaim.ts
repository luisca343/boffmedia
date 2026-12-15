"use client"

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { useQueryClient } from "@tanstack/react-query"
import { rewardView } from "../_utils/rewards"
import { claimButtonState, isAlreadyClaimed, type ClaimButtonState, type PrizeLanding } from "../_utils/claim"
import type { ArtKind } from "../_components/ItemArt"
import { arcadeKeys, useArcadeStreak, useArcadeUuid, useClaimDailyReward } from "./queries"
import { useOnline } from "./useOnline"
import { useToast } from "./useToast"

/** The prize a claim just dropped: what it is, what it looks like and where it landed. */
export interface LandedReward {
  kind: ArtKind
  label: string
  landing: PrizeLanding
  art: ReactNode
}

/** `idle` nothing happening, `claiming` the request is in flight, `dropped` the prize just fell. */
export type ClaimPhase = "idle" | "claiming" | "dropped"

/** How long the `dropped` phase lasts: the length of the drop animation. */
const DROP_MS = 950

export interface StreakClaim {
  /** Presses the one claim button. No-op while pending, offline or signed out. */
  claim: () => Promise<void>
  state: ClaimButtonState
  /** The button cannot be pressed: offline, in flight, or nothing to claim. */
  disabled: boolean
  signedIn: boolean
  online: boolean
  claimedToday: boolean
  pending: boolean
  /** A claim failed for a reason other than "already claimed". */
  failed: boolean
  phase: ClaimPhase
  /** The prize of the claim that just succeeded in this session; `null` before it. */
  landed: LandedReward | null
}

/**
 * The claim flow of Hoy: the real reward falls into the bandeja and a toast names it; a 409
 * "already claimed" is folded into the collected state without an error (the streak and the
 * inventory are re-read); any other failure is one inline error with a retry. A money day is
 * never shown as collected on failure: the collected state only ever comes from the server's
 * `claimedToday`.
 */
export function useStreakClaim(): StreakClaim {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const uuid = useArcadeUuid()
  const qc = useQueryClient()
  const streak = useArcadeStreak()
  const mutation = useClaimDailyReward()
  const online = useOnline()
  const toast = useToast()
  const [landed, setLanded] = useState<LandedReward | null>(null)
  const [dropped, setDropped] = useState(false)
  const [failed, setFailed] = useState(false)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const signedIn = Boolean(uuid)
  const claimedToday = streak.data?.claimedToday ?? false
  const pending = mutation.isPending
  const state = claimButtonState({ signedIn, online, claimedToday, pending })
  const phase: ClaimPhase = pending ? "claiming" : dropped ? "dropped" : "idle"

  const claim = useCallback(async () => {
    if (state !== "ready") return
    setFailed(false)
    const day = streak.data?.currentDay ?? 1
    try {
      const result = await mutation.mutateAsync()
      const reward = result?.reward
      if (!reward) return
      const view = rewardView(reward, t, tRoot, 42)
      setLanded({ kind: view.kind, label: view.label, landing: view.landing, art: view.art })
      setDropped(true)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => setDropped(false), DROP_MS)
      toast.show(t("claim.collected", { day, name: view.label }))
    } catch (err) {
      if (isAlreadyClaimed(err)) {
        // Retry after a network drop, or another tab claimed: the day is collected.
        await Promise.all([
          qc.invalidateQueries({ queryKey: arcadeKeys.streak(uuid ?? "") }),
          qc.invalidateQueries({ queryKey: arcadeKeys.inventory(uuid ?? "") }),
        ])
        return
      }
      setFailed(true)
    }
  }, [state, mutation, streak.data?.currentDay, t, tRoot, qc, uuid, toast])

  return {
    claim,
    state,
    disabled: state !== "ready",
    signedIn,
    online,
    claimedToday,
    pending,
    failed,
    phase,
    landed,
  }
}
