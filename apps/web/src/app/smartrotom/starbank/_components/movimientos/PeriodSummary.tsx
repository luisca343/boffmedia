"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { Card, Ico, Money } from "../ui";
import { NewLegend } from "../TxRow";
import { byCategory, type PeriodSummary as Summary } from "../../_utils/analytics";
import { CATEGORIES } from "../../_utils/categories";
import { fmtGrouped } from "../../_utils/format";
import type { Movement } from "../../_types";

/** The one-line recap above the list: how many, Entradas, Salidas, and the two notes. */
export function SummaryLine({ summary, hasNew, canClear, onClear }: { summary: Summary; hasNew: boolean; canClear: boolean; onClear: () => void }) {
  const t = useTranslations("starbank");
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 px-[var(--sb-px)] py-3 text-[0.8125rem] text-sb-fg-muted">
      <b className="text-sb-fg">{t("movimientos.count", { count: summary.count })}</b>
      <span>{t("movimientos.in")} <b className="tabular-nums text-sb-pos"><Money value={summary.income} /></b></span>
      <span>{t("movimientos.out")} <b className="tabular-nums text-sb-fg"><Money value={summary.expense} /></b></span>
      {summary.internal > 0 && <span>{t("movimientos.internalNote")}</span>}
      {hasNew && <NewLegend className="font-semibold" />}
      {canClear && <button type="button" onClick={onClear} className="font-semibold text-sb-acc hover:underline">{t("common.clearFilters")}</button>}
    </div>
  );
}

/** Side panel: Resumen of the WHOLE filtered set (not the page on screen) and "A dónde se fue". */
export function PeriodSummary({ summary, movements }: { summary: Summary; movements: readonly Movement[] }) {
  const t = useTranslations("starbank");
  const cats = React.useMemo(() => byCategory(movements, "out").slice(0, 6), [movements]);
  return (
    <aside aria-label={t("movimientos.summaryOf")} className="flex flex-col gap-4">
      <Card className="p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="m-0 font-sb-display text-[1rem] font-bold text-sb-fg">{t("movimientos.summary")}</h2>
          <span className="text-[0.78125rem] text-sb-fg-muted">{t("movimientos.count", { count: summary.count })}</span>
        </div>
        <dl className="m-0 mt-3 grid gap-2.5 text-[0.875rem]">
          <div className="flex justify-between"><dt className="text-sb-fg-muted">{t("movimientos.in")}</dt><dd className="m-0 font-extrabold tabular-nums text-sb-pos"><Money value={summary.income} /></dd></div>
          <div className="flex justify-between"><dt className="text-sb-fg-muted">{t("movimientos.out")}</dt><dd className="m-0 font-extrabold tabular-nums text-sb-fg"><Money value={summary.expense} /></dd></div>
          <div className="flex justify-between border-t border-sb-border pt-2.5"><dt className="text-sb-fg-muted">{t("movimientos.net")}</dt><dd className="m-0 font-extrabold tabular-nums"><Money value={summary.net} signed className={summary.net < 0 ? "text-sb-neg" : "text-sb-pos"} /></dd></div>
        </dl>
      </Card>
      {cats.length > 0 && (
        <Card className="p-5">
          <h2 className="m-0 font-sb-display text-[1rem] font-bold text-sb-fg">{t("movimientos.whereWent")}</h2>
          <div className="mt-3 flex flex-col gap-2.5">
            {cats.map((c) => (
              <div key={c.id} className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_auto] items-center gap-2.5 text-[0.8125rem]">
                <span className="flex min-w-0 items-center gap-1.5 text-sb-fg-2"><Ico name={CATEGORIES[c.id].icon} size={14} /><span className="truncate">{t(CATEGORIES[c.id].labelKey)}</span></span>
                <span className="h-1.5 overflow-hidden rounded-full bg-sb-surface-3"><i className="block h-full rounded-full" style={{ width: `${Math.max(3, Math.round(c.share * 100))}%`, background: c.hex }} /></span>
                <b className="tabular-nums text-sb-fg"><Money value={c.value} /> <span className="font-medium text-sb-fg-muted">{fmtGrouped(Math.round(c.share * 100))} %</span></b>
              </div>
            ))}
          </div>
        </Card>
      )}
    </aside>
  );
}
