"use client"

import { useMemo } from "react"
import type { Region, TaxiStop } from "@boffmedia/shared"
import type { EnrichedStop, Position, TaxiConfig } from "../_types"
import { regionForPoint } from "../_utils/geo"
import { enrichStops, stopCodes } from "../_utils/stops"

/**
 * Every stop, named, coded and — when the origin is known — priced and oriented against
 * it. Distance, fare and bearing move with the player, so they are derived here rather
 * than stored: one memo instead of a recompute in each surface that needs them.
 */
export function useEnrichedStops(
  stops: TaxiStop[],
  origin: Position | null,
  regions: Region[],
  cfg: TaxiConfig | null,
  balance: number | null,
): EnrichedStop[] {
  // Region lookup is O(stops × regions × vertices) and the world has hundreds of
  // regions, so it is keyed to the stops rather than the player's every step.
  const regionOf = useMemo(() => {
    const map: Record<string, string | undefined> = {}
    for (const stop of stops) map[stop.id] = regionForPoint(stop.x, stop.z, regions)
    return map
  }, [stops, regions])

  // Codes depend on the set of ids only, so they are memoised on the sorted id list.
  const idKey = useMemo(() => stops.map((s) => s.id).sort().join("|"), [stops])
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `idKey` IS the id list
  const codes = useMemo(() => stopCodes(stops.map((s) => s.id)), [idKey])

  return useMemo(
    () => enrichStops(stops, origin, regionOf, cfg, balance, codes),
    [stops, origin, regionOf, cfg, balance, codes],
  )
}
