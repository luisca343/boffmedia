import { create } from "zustand";
import { persist } from "zustand/middleware";

interface StarBankUiState {
  /** "Ocultar saldos": every amount on every screen shows as ••••• ₽. Persists on this device. */
  hideBalances: boolean;
  setHideBalances: (v: boolean) => void;
  toggleHideBalances: () => void;

  /** When the player last pressed "Marcar como visto" / left Inicio (ms epoch); null the first time. */
  lastVisitAt: number | null;
  markSeen: (at?: number) => void;
}

// Device prefs only. The account list and its balances live in TanStack Query
// (`_hooks/queries.ts`); this store never fetches.
export const useStarBankStore = create<StarBankUiState>()(
  persist(
    (set) => ({
      hideBalances: false,
      setHideBalances: (hideBalances) => set({ hideBalances }),
      toggleHideBalances: () => set((s) => ({ hideBalances: !s.hideBalances })),

      lastVisitAt: null,
      markSeen: (at) => set({ lastVisitAt: at ?? Date.now() }),
    }),
    {
      name: "starbank-prefs",
      partialize: (s) => ({ hideBalances: s.hideBalances, lastVisitAt: s.lastVisitAt }),
    },
  ),
);
