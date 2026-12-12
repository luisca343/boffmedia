"use client"

import { useCallback, useRef } from "react"
import { useQueryClient, type QueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import type { ExtendedPokemonW, PCPokemon } from "@/types/dto/pc-pokemon.dto"
import { toast } from "../_components/ui"
import { locId, usePcUi } from "../_stores/pcUiStore"
import type { SlotLoc, UndoMove } from "../_types/pc.types"
import { SLOW_MOVE_MS } from "../_utils/constants"
import { pokemonKey } from "../_utils/pokemonKey"
import { classifyMoveError, pcKeys, useCanMove, useMovePokemon, usePcUuid } from "./queries"
import { useOnline } from "./useOnline"
import { usePcNames } from "./usePcNames"

/** What sits at a slot right now, read from the caches (no subscription, no re-render). */
export function readSlot(qc: QueryClient, uuid: string | null, loc: SlotLoc): ExtendedPokemonW | null {
  if (!uuid) return null
  if (loc.kind === "party") {
    return qc.getQueryData<(ExtendedPokemonW | null)[]>(pcKeys.party(uuid))?.[loc.index] ?? null
  }
  const rows = qc.getQueryData<PCPokemon[]>(pcKeys.pc(uuid)) ?? []
  return rows.find((e) => e.box === loc.box && e.index === loc.index)?.pokemon ?? null
}

const sameLoc = (a: SlotLoc, b: SlotLoc) =>
  a.kind === b.kind && a.index === b.index && (a.kind === "party" || a.box === b.box)

/**
 * The single-move entry: pick-place, drag, dock and undo all go through here.
 *
 * `POST /pc/move` is a swap and is not idempotent, so nothing in this file ever sends
 * a move twice. A refusal rolls back (the mutation does it); an unknown outcome is
 * reconciled by the refetch the mutation runs when it settles. A landed move raises
 * no toast: the destination slot flashes.
 */
export function usePcMove() {
  const t = useTranslations("pc")
  const names = usePcNames()
  const qc = useQueryClient()
  const uuid = usePcUuid()
  const mutation = useMovePokemon()
  const canMove = useCanMove()
  const online = useOnline()
  const busy = useRef(false)

  const pokemonAt = useCallback((loc: SlotLoc) => readSlot(qc, uuid, loc), [qc, uuid])

  const refused = useCallback(
    (name: string) => toast(t("toast.moveRefused", { name }), "error", 4500),
    [t],
  )

  /** Run one swap with the slow-notice timer around it. Returns the failure kind, or null. */
  const send = useCallback(
    async (m: UndoMove): Promise<"refused" | "unknown" | null> => {
      const ui = usePcUi.getState()
      const timer = window.setTimeout(() => ui.setMoveNotice("slow"), SLOW_MOVE_MS)
      busy.current = true
      try {
        await mutation.mutateAsync(m)
        return null
      } catch (err) {
        return classifyMoveError(err)
      } finally {
        window.clearTimeout(timer)
        busy.current = false
        usePcUi.getState().setMoveNotice(null)
      }
    },
    [mutation],
  )

  /** Why a swap between these slots must not be sent, as a toast; null when it may go. */
  const blocker = useCallback(
    (from: SlotLoc, to: SlotLoc, destinationOccupied: boolean): string | null => {
      const ui = usePcUi.getState()
      if (busy.current || ui.queue) return ""
      if (!online) return t("toast.offlineBlocked")
      if ((from.kind === "party" || to.kind === "party") && ui.partyLock) return t("toast.partyLocked")
      const reason = canMove(from, to, destinationOccupied)
      return reason ? t(reason) : null
    },
    [canMove, online, t],
  )

  const move = useCallback(
    async (from: SlotLoc, to: SlotLoc): Promise<boolean> => {
      const ui = usePcUi.getState()
      if (ui.hand) ui.setHand(null)
      if (sameLoc(from, to)) return false
      const moving = pokemonAt(from)
      if (!moving) return false
      const displaced = pokemonAt(to)

      const block = blocker(from, to, displaced !== null)
      if (block !== null) {
        if (block) toast(block, "error")
        return false
      }

      const name = names.pokemonName(moving)
      const failure = await send({ from, to })
      if (failure === "refused") {
        refused(name)
        if (from.kind === "party" || to.kind === "party") usePcUi.getState().setPartyLock(true)
        return false
      }
      if (failure === "unknown") {
        toast(t("toast.moveUnknown", { name }), "info", 4500)
        return false
      }

      const after = usePcUi.getState()
      after.pushUndo({
        label: name,
        moves: [{ from, to }],
        // After the swap `to` holds what was moved and `from` holds what was there.
        expect: [
          { loc: to, key: pokemonKey(moving) },
          { loc: from, key: displaced ? pokemonKey(displaced) : null },
        ],
      })
      after.setFlash(displaced ? [locId(to), locId(from)] : [locId(to)])
      after.selectOnly(to)
      return true
    },
    [blocker, names, pokemonAt, refused, send, t],
  )

  const undo = useCallback(async (): Promise<boolean> => {
    const ui = usePcUi.getState()
    const entry = ui.undo[ui.undo.length - 1]
    if (!entry) return false
    const touchesParty = entry.moves.some((m) => m.from.kind === "party" || m.to.kind === "party")
    // These leave the entry on the stack: nothing was tried.
    if (busy.current || ui.queue) return false
    if (!online) {
      toast(t("toast.offlineBlocked"), "error")
      return false
    }
    if (touchesParty && ui.partyLock) {
      toast(t("toast.partyLocked"), "error")
      return false
    }

    ui.popUndo()
    // The game may have moved things since: swapping now could shuffle other Pokémon.
    const stale = entry.expect.some(({ loc, key }) => {
      const p = pokemonAt(loc)
      return (p ? pokemonKey(p) : null) !== key
    })
    if (stale) {
      refused(entry.label)
      return false
    }

    // New moves in reverse order, never a re-send of the originals. The first refusal
    // stops the run: what is already undone stays undone.
    const count = entry.moves.length
    const group = count > 1
    for (let i = count - 1; i >= 0; i--) {
      const m = entry.moves[i]
      const failure = await send({ from: m.to, to: m.from })
      const done = count - 1 - i
      if (failure === "refused") {
        if (group) toast(t("moveQueue.undonePartial", { label: entry.label, done, count }), "error", 4500)
        else refused(entry.label)
        if (touchesParty) usePcUi.getState().setPartyLock(true)
        return false
      }
      if (failure === "unknown") {
        if (group) toast(t("moveQueue.undoneUnknown", { label: entry.label, done, count }), "info", 4500)
        else toast(t("toast.moveUnknown", { name: entry.label }), "info", 4500)
        return false
      }
    }
    if (group) toast(t("moveQueue.undone", { label: entry.label, count }), "success")
    usePcUi.getState().setFlash(entry.expect.map((x) => locId(x.loc)))
    return true
  }, [online, pokemonAt, refused, send, t])

  return { move, undo, pokemonAt }
}
