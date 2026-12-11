"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { cn } from "@/lib/utils";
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
    // One joined strip (the canvas `.pend`): equal columns split by hairlines; two by two on phones.
    <nav aria-label={t("inicio.pendingAria")} className="grid grid-cols-2 overflow-hidden rounded-sb-md border border-sb-border bg-sb-surface shadow-sb-1 min-[700px]:auto-cols-fr min-[700px]:grid-flow-col min-[700px]:grid-cols-none">
      {tiles.map((x, i) => (
        <a key={x.k} href={x.href}
          className={cn(
            "flex min-w-0 flex-col gap-px px-4 py-3 text-sb-fg transition-colors hover:bg-sb-surface-2 focus-visible:-outline-offset-[3px] min-[700px]:px-5 min-[700px]:py-3.5 min-[1900px]:px-6 min-[1900px]:py-4 sb-low:!px-4 sb-low:!py-2",
            i % 2 === 1 && "border-l border-sb-border",
            i >= 2 && "border-t border-sb-border",
            "min-[700px]:border-t-0",
            i > 0 ? "min-[700px]:border-l min-[700px]:border-sb-border" : "",
          )}>
          <span className="text-[0.78125rem] text-sb-fg-muted sb-low:text-[0.71875rem]">{x.k}</span>
          <Money value={x.fig.amount} className="whitespace-nowrap font-sb-display text-[1.0625rem] font-extrabold tracking-[-0.01em] text-sb-fg min-[700px]:text-[1.1875rem] min-[1900px]:text-[1.3125rem] sb-low:!text-[0.9375rem]" />
          <span className="text-[0.75rem] text-sb-fg-muted min-[700px]:truncate sb-low:hidden">{x.sub}</span>
        </a>
      ))}
    </nav>
  );
}
