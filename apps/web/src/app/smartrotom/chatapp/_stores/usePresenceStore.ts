import { create } from "zustand";
import type { PresenceStatus } from "@/types/presence";

export type { PresenceStatus };

interface PresenceState {
  /** uuid -> status. Absent = offline. */
  byUuid: Record<string, PresenceStatus>;
  /** presence:list — replaces the map. */
  setList: (list: ReadonlyArray<{ uuid: string; status: PresenceStatus }>) => void;
  /** presence:update — offline removes the entry. */
  update: (uuid: string, status: PresenceStatus) => void;
}

export const usePresenceStore = create<PresenceState>()((set) => ({
  byUuid: {},
  setList: (list) => {
    const byUuid: Record<string, PresenceStatus> = {};
    for (const { uuid, status } of list) if (status !== "offline") byUuid[uuid] = status;
    set({ byUuid });
  },
  update: (uuid, status) =>
    set((s) => {
      const byUuid = { ...s.byUuid };
      if (status === "offline") delete byUuid[uuid];
      else byUuid[uuid] = status;
      return { byUuid };
    }),
}));

/** Status of one player; absent = offline. */
export const selectPresence = (uuid: string | undefined) => (s: PresenceState): PresenceStatus =>
  (uuid && s.byUuid[uuid]) || "offline";
