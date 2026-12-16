import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ChatSkin } from "../_utils/inks";

interface ChatSettingsState {
  skin: ChatSkin;
  /** null = the skin's default ink (Verde for Clásico, Cobalto for Puerto). */
  inkId: string | null;
  enterToSend: boolean;
  sounds: boolean;
  setSkin: (skin: ChatSkin) => void;
  setInk: (inkId: string | null) => void;
  setEnterToSend: (on: boolean) => void;
  setSounds: (on: boolean) => void;
}

type PersistedV2 = Pick<ChatSettingsState, "skin" | "inkId" | "enterToSend" | "sounds">;

/**
 * ChatApp's device settings (real, persisted). Light/dark does NOT live here: it comes from
 * the platform theme (`useRotomMode()`).
 * Version 2: the old `accent` hex is dropped (inks replace it); the rest start at defaults.
 */
export const useChatSettings = create<ChatSettingsState>()(
  persist(
    (set) => ({
      skin: "clasico",
      inkId: null,
      enterToSend: true,
      sounds: true,
      // Choosing a skin resets the ink to that skin's default, as the design does.
      setSkin: (skin) => set({ skin, inkId: null }),
      setInk: (inkId) => set({ inkId }),
      setEnterToSend: (enterToSend) => set({ enterToSend }),
      setSounds: (sounds) => set({ sounds }),
    }),
    {
      name: "sr-chatapp-settings",
      version: 2,
      partialize: (s): PersistedV2 => ({ skin: s.skin, inkId: s.inkId, enterToSend: s.enterToSend, sounds: s.sounds }),
      // v0/v1 stored { accent } only: drop it, keep whatever v2 fields exist.
      migrate: (persisted): PersistedV2 => {
        const p = (persisted ?? {}) as Partial<PersistedV2>;
        return {
          skin: p.skin === "puerto" ? "puerto" : "clasico",
          inkId: typeof p.inkId === "string" ? p.inkId : null,
          enterToSend: typeof p.enterToSend === "boolean" ? p.enterToSend : true,
          sounds: typeof p.sounds === "boolean" ? p.sounds : true,
        };
      },
    },
  ),
);
