"use client";
import { useQuery } from "@tanstack/react-query";
import type { StarBankAccount } from "@boffmedia/shared";
import { rotomAuthedGETOrThrow } from "@/services/boffAPI";

/** Query key of the player's personal balance; invalidate it after a transfer. */
export const MONEY_BALANCE_KEY = ["chatapp", "money", "balance"] as const;

/**
 * The balance of the player's personal (MAIN) Starbank account, read off the same route Starbank
 * uses. `data` is null when the player has no personal account. Always re-read when the tray opens:
 * the money may have moved from the Starbank screen since.
 */
export function useMoneyBalance(uuid: string) {
  return useQuery({
    queryKey: [...MONEY_BALANCE_KEY, uuid],
    queryFn: async () => {
      const accounts = await rotomAuthedGETOrThrow<StarBankAccount[]>(`/starbank/accounts/${encodeURIComponent(uuid)}`);
      const main = accounts.find((a) => a.type === "MAIN");
      return main ? Number(main.balance) : null;
    },
    enabled: Boolean(uuid),
    staleTime: 0,
    gcTime: 0,
    retry: 1,
  });
}
