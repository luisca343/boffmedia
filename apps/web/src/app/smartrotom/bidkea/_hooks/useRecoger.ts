"use client"

import { useCallback, useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit"
import { darCaja, getMcUserData } from "@/services/mcef/mcefApi"
import type { BidkeaOrders } from "./apiTypes"
import { bkKeys, useBidkeaAccount } from "./queries"

/** idle · done (delivered) · failed (bridge or jar error: retry) · locked (an earlier delivery is still finishing). */
export type RecogerOutcome = "idle" | "done" | "failed" | "locked"

const canDeliverSkins = (data: { cajaProtocol?: string; cajaSkinDelivery?: boolean } | undefined) =>
  data?.cajaProtocol === "source" && data?.cajaSkinDelivery === true

/**
 * Pickup in game through the existing Caja bridge: `darCaja("bidkea")` names the source only, the
 * mod asks the server what this player is owed and grants it two-phase (reserve, give, confirm), so
 * a disconnect loses nothing. A jar that does not advertise `cajaSkinDelivery` is never asked: it
 * would confirm a blank item and spend the purchase. A full inventory is not a state here: the mod
 * drops the «Paquete» at the player's feet (owner Q1).
 */
export function useRecoger() {
  const qc = useQueryClient()
  const inGame = useIsMinecraft()
  const { uuid } = useBidkeaAccount()
  const [outcome, setOutcome] = useState<RecogerOutcome>("idle")

  const jarQuery = useQuery({
    queryKey: ["bidkea", "jar"] as const,
    queryFn: async () => canDeliverSkins((await getMcUserData()).data),
    enabled: inGame,
    staleTime: Infinity,
    retry: false,
  })
  /** null while the game has not answered; always false outside the game. */
  const jar: boolean | null = !inGame ? false : (jarQuery.data ?? null)

  const run = useCallback(async () => {
    if (!inGame || !uuid) return
    setOutcome("idle")
    try {
      // Checked again right before the call, so a stale page never asks a jar that cannot deliver.
      if (!canDeliverSkins((await getMcUserData()).data)) {
        setOutcome("failed")
        return
      }
      const res = await darCaja("bidkea")
      if (res.error || res.data?.status === "error") {
        setOutcome("failed")
        return
      }
      if (!res.data?.objetos) {
        // Nothing owed although the list says otherwise: a reservation from an earlier try is
        // still inside its lock window. The pieces are safe.
        setOutcome("locked")
        return
      }
      const now = new Date().toISOString()
      qc.setQueryData<BidkeaOrders>(bkKeys.orders(uuid), (orders) =>
        orders
          ? {
              ...orders,
              pending: [],
              delivered: [...orders.pending.map((line) => ({ ...line, deliveredAt: now })), ...orders.delivered].slice(0, 20),
            }
          : orders,
      )
      setOutcome("done")
      // The server confirms after the game has delivered: read the real rows a moment later.
      window.setTimeout(() => void qc.invalidateQueries({ queryKey: bkKeys.orders(uuid) }), 2000)
    } catch {
      setOutcome("failed")
    }
  }, [inGame, uuid, qc])

  const { submit, isPending } = useGuardedSubmit(run)

  return { inGame, jar, outcome, delivering: isPending, collect: submit }
}
