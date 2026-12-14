"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { MyTaxiTrips } from "@boffmedia/shared"
import { apiErrorCodeFrom } from "@/services/http/core"
import { ARM_IDLE, ARM_WINDOW_MS, armReducer, type ArmAction, type ArmState } from "../_utils/arm"
import type { Receipt } from "../_utils/ticket"
import { taxiKeys, useTakeTrip } from "./queries"

export type TripPhase = "idle" | "travelling" | "receipt" | "rejected"

/** After focus leaves the pay button, how long to wait before deciding it really left. */
const BLUR_CHECK_MS = 150

/**
 * The life of one trip: idle → (armed) → travelling → receipt | rejected.
 *
 * Paying takes two presses (`_utils/arm.ts`). The mutation sends the stop and the riders who
 * accepted — the server prices the trip from the player's live position and counts only the
 * riders who really arrive — and the receipt shows what it CHARGED,
 * with the new balance read back from the server rather than computed here.
 */
export function useTrip(uuid?: string) {
  const qc = useQueryClient()
  const take = useTakeTrip(uuid)
  const [phase, setPhase] = useState<TripPhase>("idle")
  const [arm, setArm] = useState<ArmState>(ARM_IDLE)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [rejectionCode, setRejectionCode] = useState<string | null>(null)

  const armRef = useRef(arm)
  const phaseRef = useRef(phase)
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const alive = useRef(true)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (armTimer.current) clearTimeout(armTimer.current)
      if (blurTimer.current) clearTimeout(blurTimer.current)
    }
  }, [])

  const dispatch = useCallback((action: ArmAction): ArmState => {
    const next = armReducer(armRef.current, action)
    armRef.current = next
    setArm(next)
    return next
  }, [])

  const setPhaseBoth = useCallback((p: TripPhase) => {
    phaseRef.current = p
    setPhase(p)
  }, [])

  const clearArmTimer = () => {
    if (armTimer.current) clearTimeout(armTimer.current)
    armTimer.current = null
  }

  const settle = useCallback(
    async (stopId: string, riders: string[]) => {
      setPhaseBoth("travelling")
      try {
        const res = await take.mutateAsync({ stopId, riders })
        // Read the balance back before showing it: the receipt must say what the server
        // has, not what the page thinks it has.
        await Promise.all([
          qc.refetchQueries({ queryKey: taxiKeys.balance(uuid) }),
          qc.refetchQueries({ queryKey: [...taxiKeys.trips, uuid] }),
        ])
        if (!alive.current) return
        // A paid trip sealed the box the card now ends on; a free one starts the card again.
        const sealedNow = qc.getQueryData<MyTaxiTrips>([...taxiKeys.trips, uuid])?.bono.sealed ?? null
        setReceipt({
          stopId,
          charged: res.charged,
          distance: res.distance,
          transactionId: res.transactionId,
          tripId: res.tripId,
          kind: res.kind === "free" ? "free" : "paid",
          sealedBox: res.kind === "free" ? null : sealedNow,
          riders: res.riders,
          leftBehind: res.leftBehind,
          at: Date.now(),
          balanceAfter: qc.getQueryData<number>(taxiKeys.balance(uuid)) ?? null,
        })
        setPhaseBoth("receipt")
      } catch (error) {
        if (!alive.current) return
        setRejectionCode(apiErrorCodeFrom(error) ?? null)
        setPhaseBoth("rejected")
      }
    },
    [qc, take, uuid, setPhaseBoth],
  )

  /** A press on the pay button. `viaKeyboard` is `event.detail === 0` at the call site. */
  const press = useCallback(
    (stopId: string, viaKeyboard: boolean, riders: string[] = []) => {
      if (phaseRef.current !== "idle") return
      const next = dispatch({ type: "press", viaKeyboard, now: Date.now() })
      clearArmTimer()
      if (next.fire) {
        void settle(stopId, riders)
      } else if (next.armed && !next.viaKeyboard) {
        armTimer.current = setTimeout(() => dispatch({ type: "timeout" }), ARM_WINDOW_MS)
      }
    },
    [dispatch, settle],
  )

  /** Focus left the pay button: a keyboard arm lapses once it is sure focus really went. */
  const blur = useCallback(() => {
    if (blurTimer.current) clearTimeout(blurTimer.current)
    blurTimer.current = setTimeout(() => {
      const active = document.activeElement
      if (active instanceof HTMLElement && active.hasAttribute("data-tx-pay")) return
      if (phaseRef.current === "idle") dispatch({ type: "blur" })
    }, BLUR_CHECK_MS)
  }, [dispatch])

  /** Back to the start: a different stop was picked, the ticket closed, or «Reintentar». */
  const reset = useCallback(() => {
    clearArmTimer()
    dispatch({ type: "reset" })
    setReceipt(null)
    setRejectionCode(null)
    setPhaseBoth("idle")
  }, [dispatch, setPhaseBoth])

  return {
    phase,
    armed: arm.armed,
    armViaKeyboard: arm.viaKeyboard,
    receipt,
    rejectionCode,
    press,
    blur,
    reset,
  }
}
