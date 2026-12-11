import { useMemo } from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { useApiError } from "@/hooks/useApiError";
import { useAccounts } from "./queries";

/**
 * The player's accounts, main first, with the totals every Cartera screen needs. There is
 * no "active account": Inicio shows all of them together, and the screens that scope to one
 * (Análisis pills, the Movimientos Cuenta filter, Cuentas) hold that choice themselves.
 */
export default function useStarBank() {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const uuid = useRotomUuid();
  const { data, error, isLoading, isFetching, refetch, dataUpdatedAt } = useAccounts(uuid);

  const accounts = useMemo<StarBankAccount[]>(
    () => [...(data ?? [])].sort((a, b) => Number(b.type === "MAIN") - Number(a.type === "MAIN") || a.id - b.id),
    [data],
  );
  const total = useMemo(() => accounts.reduce((s, a) => s + a.balance, 0), [accounts]);
  const ownedIds = useMemo(() => new Set(accounts.map((a) => a.id)), [accounts]);
  const main = accounts.find((a) => a.type === "MAIN") ?? null;

  return {
    uuid,
    accounts,
    main,
    count: accounts.length,
    total,
    ownedIds,
    error: error ? apiError(error, t("estados.errorTitle")) : null,
    isLoading,
    isFetching,
    refetch,
    /** ms epoch of the last successful accounts load (0 = never). */
    loadedAt: dataUpdatedAt,
  };
}
