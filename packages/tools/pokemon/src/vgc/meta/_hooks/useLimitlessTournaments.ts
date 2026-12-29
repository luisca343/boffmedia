"use client";

import { useMemo, useState } from "react";
import { useLimitlessQuery } from "./useLimitlessQuery";
import { LimitlessTournament, VgcMetaService } from "../../service";

export function useLimitlessTournaments(regulationId?: string): {
  tournaments: LimitlessTournament[];
  loading:     boolean;
  error:       string | null;
  reload:      () => void;
} {
  const [tick, setTick] = useState(0);
  const load = useMemo(() => regulationId
    ? () => VgcMetaService.getLimitlessTournaments(regulationId) : null, [regulationId, tick]);
  const { value, loading, error } = useLimitlessQuery(load, "Failed to load tournaments.");
  return { tournaments: value ?? [], loading, error, reload: () => setTick(t => t + 1) };
}
