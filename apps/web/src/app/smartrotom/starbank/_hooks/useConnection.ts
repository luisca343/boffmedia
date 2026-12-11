"use client";

import useSocketStore from "@/stores/useSocketStore";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { useAccounts } from "./queries";

export type ConnectionState = "connected" | "connecting" | "offline";

/**
 * Whether Starbank can reach Teras right now, for the sidebar foot, the offline banner,
 * Pagos and the Bandeja. Taken from the SmartRotom socket (the one live link there is):
 * connected, or reconnecting/dialling/not yet dialled = connecting, or refused = offline.
 * `lastLoadedAt` is when the accounts query last got an answer (the "datos de las HH:MM").
 */
export function useConnection(): { state: ConnectionState; offline: boolean; lastLoadedAt: number | null } {
  const uuid = useRotomUuid();
  const connectionState = useSocketStore((s) => s.connectionState);
  const isConnecting = useSocketStore((s) => s.isConnecting);
  const hasSocket = useSocketStore((s) => s.socket !== null);
  const { dataUpdatedAt } = useAccounts(uuid);

  const state: ConnectionState =
    connectionState === "connected"
      ? "connected"
      : connectionState === "reconnecting" || isConnecting || (!hasSocket && connectionState === "offline")
        ? "connecting"
        : "offline";

  return { state, offline: state === "offline", lastLoadedAt: dataUpdatedAt > 0 ? dataUpdatedAt : null };
}

export default useConnection;
