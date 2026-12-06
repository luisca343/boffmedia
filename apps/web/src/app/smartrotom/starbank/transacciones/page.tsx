"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import useStarBank from "../_hooks/useStarBank";
import { useTransactions } from "../_hooks/queries";
import { PageHeader, Card, Kpi, Button, CategoryChip, Ico, Seg, Input, Skeleton } from "../_components/ui";
import { TxDetail } from "../_components/TxDetail";
import { CATEGORIES, resolveCategory, type CategoryId } from "../_utils/categories";
import { income, expense, withinDays } from "../_utils/analytics";
import { formatMoney, fmtDate, fmtTime } from "../_utils/format";
import { isOutgoing, displayName, balanceAfter } from "../_utils/account";
import { cn } from "@/lib/utils";
import type { SBTransaction } from "../_types";

type SortId = "amount" | "balance" | "date";

export default function Transacciones() {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const { activeAccount } = useStarBank();

  const PERIODS = [
    { id: "7d", label: t("graficas.rangeLabels.7d"), days: 7 },
    { id: "30d", label: t("graficas.rangeLabels.30d"), days: 30 },
    { id: "90d", label: t("graficas.rangeLabels.90d"), days: 90 },
    { id: "all", label: t("transacciones.all"), days: 9999 },
  ];
  const TYPES = [
    { id: "all", label: t("transacciones.all") },
    { id: "in", label: t("transacciones.entriesLabel") },
    { id: "out", label: t("transacciones.exitsLabel") },
  ];
  const accId = activeAccount?.id ?? -1;
  const { data: transactions, isLoading } = useTransactions(accId, 100);

  const [period, setPeriod] = React.useState("30d");
  const [type, setType] = React.useState("all");
  const [cat, setCat] = React.useState<"all" | CategoryId>("all");
  const [q, setQ] = React.useState("");
  const [sort, setSort] = React.useState<{ id: SortId; dir: "asc" | "desc" }>({ id: "date", dir: "desc" });
  const [openTx, setOpenTx] = React.useState<SBTransaction | null>(null);

  const all = (transactions ?? []) as SBTransaction[];

  const filtered = React.useMemo(() => {
    const days = PERIODS.find((p) => p.id === period)?.days ?? 30;
    return withinDays(all, days)
      .filter((t) => type === "all" || (type === "in" ? !isOutgoing(t, accId) : isOutgoing(t, accId)))
      .filter((t) => cat === "all" || resolveCategory(t).id === cat)
      .filter((t) => !q || t.reason?.toLowerCase().includes(q.toLowerCase()) || (t.displayName ?? "").toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => {
        const dir = sort.dir === "desc" ? -1 : 1;
        if (sort.id === "amount") return ((isOutgoing(a, accId) ? -a.amount : a.amount) - (isOutgoing(b, accId) ? -b.amount : b.amount)) * dir;
        if (sort.id === "balance") return (balanceAfter(a, accId) - balanceAfter(b, accId)) * dir;
        return (+new Date(a.date) - +new Date(b.date)) * dir;
      });
  }, [all, accId, period, type, cat, q, sort]);

  const inc = income(filtered, accId);
  const exp = expense(filtered, accId);

  function toggleSort(id: SortId) {
    setSort((s) => ({ id, dir: s.id === id && s.dir === "desc" ? "asc" : "desc" }));
  }

  function SortHead({ id, label }: { id: SortId; label: string }) {
    const on = sort.id === id;
    return (
      <Button variant="ghost" size="sm" onClick={() => toggleSort(id)} className="-mx-2 gap-1.5 uppercase tracking-[0.06em] text-sb-fg-muted hover:text-sb-fg">
        {label}
        <Ico name="sort" size={12} className={on ? "opacity-100" : "opacity-40"} />
      </Button>
    );
  }

  if (isLoading || !activeAccount) {
    return (
      <>
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[6.5rem] rounded-sb-lg" />)}</div>
        <Skeleton className="h-96 rounded-sb-lg" />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={t("transacciones.title")}
        sub={t("transacciones.sub", { name: displayName(activeAccount.name) })}
        actions={<Button variant="neutral"><Ico name="download" size={14} /> {t("common.export")}</Button>}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Kpi label={t("transacciones.currentBalance")} value={formatMoney(activeAccount.balance)} icon="card" variant="accent" />
        <Kpi label={t("transacciones.incomePeriod")} value={formatMoney(inc)} icon="arrUR" variant="ok" sub={t("transacciones.entries", { count: filtered.filter((t2) => !isOutgoing(t2, accId)).length })} />
        <Kpi label={t("transacciones.expensePeriod")} value={formatMoney(exp)} icon="arrDR" variant="bad" sub={t("transacciones.exits", { count: filtered.filter((t2) => isOutgoing(t2, accId)).length })} />
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-sb-border bg-sb-surface px-4 py-3">
          <Seg options={PERIODS} value={period} onChange={setPeriod} />
          <Seg options={TYPES} value={type} onChange={setType} />
          <FChip active={cat === "all"} onClick={() => setCat("all")}><Ico name="filter" size={12} /> {t("transacciones.allCategories")}</FChip>
          {Object.values(CATEGORIES).map((c) => (
            <FChip key={c.id} active={cat === c.id} activeClass={cn(c.soft, c.text, "border-current")} onClick={() => setCat(cat === c.id ? "all" : c.id)}>
              <span aria-hidden="true" className={cn("size-1.5 rounded-full", c.dotBg)} />
              {t(`categories.${c.id}`)}
            </FChip>
          ))}
          <div className="relative ml-auto min-w-[12.5rem]">
            <Ico name="search" size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-sb-fg-subtle" />
            <Input className="pl-8" placeholder={t("common.search") + "…"} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        <div className="overflow-auto">
          <table className="w-full border-separate border-spacing-0">
            <thead>
              <tr>
                <Th className="w-[17.5rem]">{t("transacciones.counterparty")}</Th>
                <Th>{t("transacciones.concept")}</Th>
                <Th>{t("transacciones.category")}</Th>
                <Th align="right"><SortHead id="amount" label={t("transacciones.amount")} /></Th>
                <Th align="right"><SortHead id="balance" label={t("transacciones.balance")} /></Th>
                <Th align="right"><SortHead id="date" label={t("transacciones.date")} /></Th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-sb-fg-muted">{t("transacciones.noResults")}</td></tr>
              ) : (
                filtered.map((tx, i) => {
                  const c = resolveCategory(tx);
                  const out = isOutgoing(tx, accId);
                  return (
                    <tr key={`${tx.date}-${i}`} onClick={() => setOpenTx(tx)} className="cursor-pointer transition-colors hover:bg-sb-surface-2">
                      <Td>
                        {/* Keyboard path to the detail; the row click is the mouse extra. */}
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); setOpenTx(tx); }}
                          className="block rounded-sb-md text-left"
                        >
                          <span className="block text-[0.8125rem] font-semibold">{displayName(tx.displayName)}</span>
                          <span className="block text-[0.6875rem] text-sb-fg-muted">{out ? t("transacciones.exit") : t("transacciones.entry")}</span>
                        </button>
                      </Td>
                      <Td className="text-sb-fg-2">{tx.reason}</Td>
                      <Td>
                        <CategoryChip category={c} label={t(`categories.${c.id}`)} />
                      </Td>
                      <Td align="right">
                        <span className={cn("font-semibold tabular-nums", out ? "text-sb-neg" : "text-sb-pos")}>{out ? "− " : "+ "}{formatMoney(tx.amount)}</span>
                      </Td>
                      <Td align="right" className="tabular-nums">{formatMoney(balanceAfter(tx, accId))}</Td>
                      <Td align="right" className="text-sb-fg-muted tabular-nums">
                        <div>{fmtDate(tx.date, "short", locale)}</div>
                        <div className="text-[0.6875rem]">{fmtTime(tx.date, locale)}</div>
                      </Td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-sb-border p-4">
          <div className="text-[0.8125rem] text-sb-fg-muted">
            {t("transacciones.showing", { count: filtered.length })}
          </div>
          <div className="flex gap-2">
            <Button variant="neutral" size="sm" disabled><Ico name="arrL" size={14} /> {t("transacciones.previous")}</Button>
            <Button variant="neutral" size="sm">{t("transacciones.next")} <Ico name="arrR" size={14} /></Button>
          </div>
        </div>
      </Card>

      {openTx && <TxDetail tx={openTx} activeAccountId={accId} onClose={() => setOpenTx(null)} />}
    </>
  );
}

function Th({ children, align = "left", className }: { children: React.ReactNode; align?: "left" | "right"; className?: string }) {
  return (
    <th className={cn("sticky top-0 border-b border-sb-border bg-sb-surface-2 px-4 py-3 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-sb-fg-muted", align === "right" ? "text-right" : "text-left", className)}>
      {children}
    </th>
  );
}
function Td({ children, align = "left", className }: { children: React.ReactNode; align?: "left" | "right"; className?: string }) {
  return <td className={cn("border-b border-sb-border px-4 py-3 text-[0.8125rem]", align === "right" ? "text-right" : "text-left", className)}>{children}</td>;
}
function FChip({ children, active, activeClass, onClick }: { children: React.ReactNode; active?: boolean; activeClass?: string; onClick?: () => void }) {
  return (
    <Button variant={active ? "soft" : "neutral"} size="sm" aria-pressed={!!active} onClick={onClick} className={cn("rounded-sb-pill", active && activeClass)}>
      {children}
    </Button>
  );
}
