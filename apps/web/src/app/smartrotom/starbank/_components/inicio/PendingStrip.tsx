"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { Money } from "../ui";
import { useRequests } from "../../_hooks/queries";
import { requestFigures } from "../../_utils/requests";

export interface PendingFigure { amount: number; count: number }

/**
 * Money that is not in a balance yet. Only figures with something behind them are shown
 * (a "0 ₽ por cobrar" tile teaches nothing), and the strip is absent when there is none.
 */
export function PendingStrip({ deposit, collect, toPay }: { deposit: PendingFigure; collect: PendingFigure; /** Fines; payment requests addressed to the player are added here. */ toPay: PendingFigure }) {
  const t = useTranslations("starbank");
  const { data: requests } = useRequests(useRotomUuid());
  const fig = requestFigures(requests ?? []);
  const pay = { amount: toPay.amount + fig.toPay.amount, count: toPay.count + fig.toPay.count };
  const tiles = [
    { k: t("inicio.strip.deposit"), fig: deposit, sub: t("inicio.strip.depositSub", { count: deposit.count }), href: "#sb-mercado" },
    { k: t("inicio.strip.collect"), fig: collect, sub: t("inicio.strip.collectSub", { count: collect.count }), href: "#sb-mercado" },
    { k: t("inicio.strip.owed"), fig: fig.owed, sub: t("inicio.strip.owedSub", { count: fig.owed.count }), href: "#sb-bandeja" },
    { k: t("inicio.strip.pay"), fig: pay, sub: t("inicio.strip.paySub", { count: pay.count }), href: "#sb-bandeja" },
  ].filter((x) => x.fig.amount > 0);
  if (tiles.length === 0) return null;
  return (
    <nav aria-label={t("inicio.pendingAria")} className="grid grid-cols-[repeat(auto-fit,minmax(11rem,1fr))] gap-3">
      {tiles.map((x) => (
        <a key={x.k} href={x.href} className="flex flex-col gap-0.5 rounded-sb-md border border-sb-border bg-sb-surface px-4 py-3 shadow-sb-1 transition-colors hover:bg-sb-surface-2">
          <span className="text-[0.75rem] font-semibold uppercase tracking-[0.04em] text-sb-fg-muted">{x.k}</span>
          <Money value={x.fig.amount} className="font-sb-display text-[1.375rem] font-extrabold tracking-[-0.02em] text-sb-fg" />
          <span className="text-[0.75rem] text-sb-fg-muted">{x.sub}</span>
        </a>
      ))}
    </nav>
  );
}
