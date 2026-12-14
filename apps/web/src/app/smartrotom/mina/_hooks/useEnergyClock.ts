"use client"

import { useEffect, useRef, useState } from "react"
import { useMinaEnergy } from "./queries"
import { nextCellFill } from "../_utils/format"

/**
 * The energy bar's numbers and countdown.
 *
 * The server answers `timeToNextCharge` as of the moment it computed it, so the live remaining
 * time is that value minus the time since the response landed (`dataUpdatedAt`) — never since
 * `lastCharge`, which is stale after a spend. Ticks once a second; refetches once at zero.
 */
export function useEnergyClock() {
  const query = useMinaEnergy()
  const { data, dataUpdatedAt, refetch } = query
  const [now, setNow] = useState(() => Date.now())

  const energy = data?.energy ?? 0
  const max = data?.maxEnergy ?? 10
  const full = Boolean(data) && energy >= max
  const base = data?.timeToNextCharge ?? 0
  const counting = Boolean(data) && !full && base > 0

  useEffect(() => {
    if (!counting) return
    setNow(Date.now())
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [counting, dataUpdatedAt])

  const remainingMs = counting ? Math.max(0, base - (now - dataUpdatedAt)) : 0

  // One refetch per data version: the next response carries a new dataUpdatedAt and re-arms it.
  const firedFor = useRef(0)
  useEffect(() => {
    if (counting && remainingMs <= 0 && firedFor.current !== dataUpdatedAt) {
      firedFor.current = dataUpdatedAt
      void refetch()
    }
  }, [counting, remainingMs, dataUpdatedAt, refetch])

  return {
    query,
    /** No answer yet (also true while the query is disabled for lack of a session). */
    loading: query.isPending,
    error: query.isError,
    energy,
    max,
    full,
    remainingMs,
    /** Fill share (0-1) of the next, still-charging cell. */
    nextFill: full || !counting ? 0 : nextCellFill(remainingMs),
    refetch,
  }
}
