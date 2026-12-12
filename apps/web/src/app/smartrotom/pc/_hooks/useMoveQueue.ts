"use client"

import { useCallback } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { toast } from "../_components/ui"
import { groupUndoEntry, type QueuedMove } from "../_utils/movePlan"
import { pokemonKey } from "../_utils/pokemonKey"
import { locId, usePcUi } from "../_stores/pcUiStore"
import { classifyMoveError, useMovePokemon, usePcUuid } from "./queries"
import { readSlot } from "./usePcMove"

// The move planners are pure and live in `_utils/movePlan`; re-exported here so the
// call sites keep importing the queue and its plans from one place.
export { planBulkMove, planOrganize } from "../_utils/movePlan"
export type { QueuedMove } from "../_utils/movePlan"

export type { QueueState as QueueProgress } from "../_stores/pcUiStore"

/**
 * `POST /pc/move` moves exactly one Pokémon, so anything bulk — moving a multi-
 * selection into a box, auto-organising a box — is a *sequence* of real moves against
 * the Minecraft server. There is no batch endpoint and we are not inventing one.
 *
 * The moves are issued one at a time, in order, because each is a swap whose result
 * the next one depends on. The queue stops at the first failure rather than charging
 * on and scrambling the box: what already landed stays landed (it is only a
 * reordering, so nothing is lost), and the user is told how far it got. A move whose
 * outcome is unknown is never re-sent (a swap sent twice swaps back): the mutation's
 * own refetch reconciles it.
 *
 * A run — whole, partial or cancelled — leaves exactly one undo entry holding the moves
 * that landed; `usePcMove().undo` reverses them as new moves.
 *
 * Progress and cancel live in the store, so the toolbar shows one progress row
 * whoever started the queue, and a second queue cannot start while one runs.
 */
export function useMoveQueue() {
  const t = useTranslations("pc")
  const move = useMovePokemon()
  const qc = useQueryClient()
  const uuid = usePcUuid()
  const progress = usePcUi((s) => s.queue)

  const cancel = useCallback(() => usePcUi.getState().requestQueueCancel(), [])

  const run = useCallback(
    async (moves: QueuedMove[], label: string, undoLabel?: string): Promise<boolean> => {
      if (moves.length === 0) return true
      const ui = usePcUi.getState()
      if (ui.queue) return false
      if (!navigator.onLine) {
        toast(t("toast.offlineBlocked"), "error")
        return false
      }
      ui.clearQueueCancel()
      ui.setQueue({ done: 0, total: moves.length, label })
      if (ui.hand) ui.setHand(null)

      let applied = 0
      // Keys before the first move: the undo entry replays them, so it never waits on a refetch.
      const before = new Map<string, string | null>()
      for (const { from, to } of moves) {
        for (const l of [from, to]) {
          const p = readSlot(qc, uuid, l)
          before.set(locId(l), p ? pokemonKey(p) : null)
        }
      }
      try {
        for (let i = 0; i < moves.length; i++) {
          if (usePcUi.getState().queueCancel) {
            toast(t("moveQueue.cancelled", { label, applied: i, count: moves.length }), "info")
            return false
          }
          try {
            await move.mutateAsync(moves[i])
          } catch (err) {
            const args = { label, done: i, count: moves.length }
            const msg = classifyMoveError(err) === "refused" ? t("moveQueue.interrupted", args) : t("moveQueue.unknown", args)
            toast(msg, "error", 4500)
            return false
          }
          applied = i + 1
          usePcUi.getState().setQueue({ done: applied, total: moves.length, label })
        }
        return true
      } finally {
        const after = usePcUi.getState()
        if (applied > 0) {
          const done = moves.slice(0, applied)
          after.pushUndo(groupUndoEntry(undoLabel ?? t("moveQueue.undoGroup"), done, (l) => before.get(locId(l)) ?? null))
          after.setFlash(done.map((m) => locId(m.to)))
        }
        after.setQueue(null)
      }
    },
    [move, qc, uuid, t],
  )

  return { run, cancel, progress, isRunning: progress !== null }
}
