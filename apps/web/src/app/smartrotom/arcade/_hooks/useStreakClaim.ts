"use client"

import { useCallback, useState } from "react"
import { useTranslations } from "next-intl"
import { useQueryClient } from "@tanstack/react-query"
import type { DailyRewardItem } from "@boffmedia/shared"
import { rewardView } from "../_utils/rewards"
import { claimButtonState, isAlreadyClaimed, type ClaimButtonState } from "../_utils/claim"
import type { ArCelebrationReward } from "../_components/ui"
import { arcadeKeys, useArcadeStreak, useArcadeUuid, useClaimDailyReward } from "./queries"
import { useOnline } from "./useOnline"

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
  celebration: ArCelebrationReward | null
  closeCelebration: () => void
}

/**
 * The claim flow Hoy and Racha share: celebration with the real reward, a 409
 * "already claimed" folded into the claimed state without an error, one error
 * state for everything else.
 */
export function useStreakClaim(): StreakClaim {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const uuid = useArcadeUuid()
  const qc = useQueryClient()
  const streak = useArcadeStreak()
  const mutation = useClaimDailyReward()
  const online = useOnline()
  const [celebration, setCelebration] = useState<ArCelebrationReward | null>(null)
  const [failed, setFailed] = useState(false)

  const signedIn = Boolean(uuid)
  const claimedToday = streak.data?.claimedToday ?? false
  const pending = mutation.isPending
  const state = claimButtonState({ signedIn, online, claimedToday, pending })

  const claim = useCallback(async () => {
    if (state !== "ready") return
    setFailed(false)
    try {
      const result = await mutation.mutateAsync()
      const reward = result?.reward as DailyRewardItem | undefined
      if (!reward) return
      const view = rewardView(reward, t, tRoot, 64)
      const type = String(reward.type).toLowerCase()
      setCelebration({
        name: view.label,
        // The row the claim dropped into the inventory carries the real rarity.
        // A money reward has no row, so it keeps the neutral "rare" frame.
        rarity: result.inventoryItems?.[0]?.rarity ?? "rare",
        amount: type === "money" ? reward.amount : null,
        art: view.art,
      })
    } catch (err) {
      if (isAlreadyClaimed(err)) {
        // Retry after a network drop, or another tab claimed: the day is claimed.
        await Promise.all([
          qc.invalidateQueries({ queryKey: arcadeKeys.streak(uuid ?? "") }),
          qc.invalidateQueries({ queryKey: arcadeKeys.inventory(uuid ?? "") }),
        ])
        return
      }
      setFailed(true)
    }
  }, [state, mutation, t, tRoot, qc, uuid])

  const closeCelebration = useCallback(() => setCelebration(null), [])

  return {
    claim,
    state,
    disabled: state !== "ready",
    signedIn,
    online,
    claimedToday,
    pending,
    failed,
    celebration,
    closeCelebration,
  }
}
