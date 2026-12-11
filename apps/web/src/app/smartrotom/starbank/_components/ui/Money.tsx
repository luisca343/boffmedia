"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useStarBankStore } from "../../_stores/useStarBankStore";
import { fmtMoney, fmtMoneySigned } from "../../_utils/format";

/**
 * Every ₽ amount in Starbank goes through here (or `useMoney`), so "Ocultar saldos" masks
 * balances and amounts on every screen at once and the choice persists on this device.
 */
export function useMoney() {
  const hide = useStarBankStore((s) => s.hideBalances);
  return React.useMemo(
    () => ({
      hide,
      money: (n: number) => fmtMoney(n, hide),
      signed: (n: number) => fmtMoneySigned(n, hide),
    }),
    [hide],
  );
}

export function Money({ value, signed = false, className }: { value: number; signed?: boolean; className?: string }) {
  const t = useTranslations("starbank");
  const { hide, money, signed: sg } = useMoney();
  return (
    <span className={cn("tabular-nums", className)} aria-label={hide ? t("shell.hidden") : undefined}>
      {signed ? sg(value) : money(value)}
    </span>
  );
}
