"use client";

import { useMemo } from "react";
import { useLimitlessQuery } from "./useLimitlessQuery";
import { DivergenceResult, VgcMetaService } from "../../service";

interface UseDivergenceResult {
  result:  DivergenceResult | null;
  loading: boolean;
  error:   string | null;
}

/**
 * Fetches ladder-vs-tournament divergence data.
 * Skips the fetch when `regulationId` is undefined.
 * - `tournamentId` = specific tournament; omit for combined across the regulation.
 * - `month` / `cutoff` = Smogon baseline; backend defaults to latest snapshot / 1760.
 */
export function useDivergence(
  regulationId: string | undefined,
  tournamentId: number | "combined" | undefined,
  month: string,
  cutoff: number,
): UseDivergenceResult {
  const load = useMemo(() => regulationId ? () => VgcMetaService.getDivergence({
    regulationId, tournamentId: typeof tournamentId === "number" ? tournamentId : undefined,
    month: month || undefined, cutoff,
  }) : null, [regulationId, tournamentId, month, cutoff]);
  const { value, loading, error } = useLimitlessQuery(load, "Failed to load divergence data.");
  return { result: value, loading, error };
}
