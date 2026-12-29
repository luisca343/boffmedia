"use client";

import { useMemo } from "react";
import { useLimitlessQuery } from "./useLimitlessQuery";
import { LimitlessPlayerEntry, VgcMetaService } from "../../service";

export function useLimitlessPlayers(tournamentId: number | undefined): {
  players: LimitlessPlayerEntry[];
  loading: boolean;
  error:   string | null;
} {
  const load = useMemo(() => tournamentId
    ? () => VgcMetaService.getLimitlessPlayers(tournamentId) : null, [tournamentId]);
  const { value, loading, error } = useLimitlessQuery(load, "Failed to load players.");
  return { players: value ?? [], loading, error };
}
