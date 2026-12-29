"use client";

import { useMemo } from "react";
import { useLimitlessQuery } from "./useLimitlessQuery";
import { PokemonUsageDetail, VgcMetaService } from "../../service";

interface LimitlessUsageResult {
  entries:    PokemonUsageDetail[];
  entriesMap: Map<string, PokemonUsageDetail>;
  loading:    boolean;
  error:      string | null;
}

/**
 * Fetches Limitless usage data.
 * - If `tournamentId` is provided, fetches that tournament's usage.
 * - If `regulationId` is provided (and `tournamentId` is undefined/"combined"),
 *   fetches the combined usage across all done tournaments in the regulation.
 */
export function useLimitlessUsage(
  tournamentId: number | "combined" | undefined,
  regulationId?: string,
): LimitlessUsageResult {
  const load = useMemo(() => {
    if (typeof tournamentId === "number") return () => VgcMetaService.getLimitlessUsage(tournamentId);
    return regulationId ? () => VgcMetaService.getLimitlessCombinedUsage(regulationId) : null;
  }, [tournamentId, regulationId]);
  const { value, loading, error } = useLimitlessQuery(load, "Failed to load usage data.");
  const entries = useMemo(() => value ?? [], [value]);
  const entriesMap = useMemo(() => new Map(entries.map(e => [e.speciesId, e])), [entries]);
  return { entries, entriesMap, loading, error };
}
