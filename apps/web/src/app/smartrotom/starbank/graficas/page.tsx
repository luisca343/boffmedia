"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import useStarBank from "../_hooks/useStarBank";
import { useEconomy, useMovements } from "../_hooks/queries";
import { Button, Card, Ico, Money, Seg, Skeleton, useMoney } from "../_components/ui";
import { Pill } from "../_components/movimientos/FilterBar";
import { TxRow } from "../_components/TxRow";
import { TxDetail } from "../_components/TxDetail";
import { biggestSpends, byCategory, dailyBalanceSeries, periodSummary, type CategoryTotal, type DayBalance } from "../_utils/analytics";
import { CATEGORIES } from "../_utils/categories";
import { fmtDate, fmtGrouped, MASKED_MONEY } from "../_utils/format";
import type { Movement } from "../_types";

const DAY = 86_400_000;
const RANGES = [7, 30, 90, 365] as const;
type Range = (typeof RANGES)[number];

function startOfDayISO(daysAgo: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() - daysAgo * DAY).toISOString();
}

// ── balance chart with tap-a-point ──────────────────────────────────────────

const W = 1000;
const H = 300;

function BalanceChart({ series }: { series: readonly DayBalance[] }) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const { money, hide } = useMoney();
  const [picked, setPicked] = React.useState<number | null>(null);
  React.useEffect(() => setPicked(null), [series]);

  const geo = React.useMemo(() => {
    if (series.length < 2) return null;
    const vals = series.map((d) => d.balance);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const range = max - min || 1;
    const pts = series.map((d, i) => ({ i, x: (i / (series.length - 1)) * W, y: H - 30 - ((d.balance - min) / range) * (H - 70), d }));
    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const step = Math.max(1, Math.ceil(pts.length / 24));
    const tappable = pts.filter((p) => p.i % step === 0 || p.i === pts.length - 1);
    return { pts, line, area: `${line} L${W},${H} L0,${H} Z`, min, max, tappable };
  }, [series]);
  if (!geo) return null;
  const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;
  const tip = picked != null ? geo.pts[picked] : null;
  const tick = (v: number) => (hide ? MASKED_MONEY : `${fmtGrouped(v)} ₽`);
  const dayText = (d: DayBalance) => fmtDate(`${d.day}T00:00:00`, "short", locale);

  return (
    <div className="relative mt-2 h-52 min-[1500px]:h-64" role="group" aria-label={t("analisis.tapPoint")}>
      {[0, 1].map((i) => {
        const y = i === 0 ? 20 : H - 30;
        return (
          <React.Fragment key={i}>
            <div aria-hidden="true" className="absolute inset-x-0 border-t border-dashed border-sb-border" style={{ top: pct(y, H) }} />
            <span aria-hidden="true" className="absolute left-0 -translate-y-[125%] text-[0.71875rem] tabular-nums text-sb-fg-muted" style={{ top: pct(y, H) }}>{tick(i === 0 ? geo.max : geo.min)}</span>
          </React.Fragment>
        );
      })}
      <svg aria-hidden="true" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
        <path d={geo.area} className="fill-sb-cob/10" />
        <path d={geo.line} className="fill-none stroke-sb-cob" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {geo.tappable.map((p) => (
        <button
          key={p.i}
          type="button"
          aria-label={t("analisis.pointTip", { day: dayText(p.d), balance: money(p.d.balance) })}
          aria-pressed={picked === p.i}
          onClick={() => setPicked(picked === p.i ? null : p.i)}
          className="group absolute grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full"
          style={{ left: pct(p.x, W), top: pct(p.y, H) }}
        >
          <span className={cn("size-2 rounded-full ring-2 transition-colors group-hover:bg-sb-gold group-hover:ring-sb-gold", picked === p.i ? "bg-sb-gold ring-sb-gold ring-offset-2 ring-offset-sb-surface" : "bg-sb-surface ring-sb-cob")} />
        </button>
      ))}
      {tip && (
        <div role="status" className="pointer-events-none absolute z-[2] -translate-x-1/2 -translate-y-[135%] whitespace-nowrap rounded-sb-sm border border-sb-border bg-sb-surface px-2.5 py-1.5 text-[0.78125rem] font-bold tabular-nums shadow-sb-2" style={{ left: pct(Math.min(Math.max(tip.x, 90), W - 90), W), top: pct(tip.y, H) }}>
          {t("analisis.pointTip", { day: dayText(tip.d), balance: money(tip.d.balance) })}
        </div>
      )}
      <span aria-hidden="true" className="absolute -bottom-5 left-0 text-[0.71875rem] text-sb-fg-muted">{dayText(series[0])}</span>
      <span aria-hidden="true" className="absolute -bottom-5 right-0 text-[0.71875rem] text-sb-fg-muted">{t("inicio.chartToday")}</span>
    </div>
  );
}

// ── entradas y salidas bars ─────────────────────────────────────────────────

interface Bucket { label: string; income: number; expense: number }

/** `range` days split into equal slices, oldest first, sums over the whole set (internal moves excluded). */
function buckets(movs: readonly Movement[], range: Range, locale: string): Bucket[] {
  const count = range === 7 ? 7 : range === 30 ? 6 : range === 90 ? 6 : 12;
  const start = +new Date(startOfDayISO(range - 1));
  const span = (range * DAY) / count;
  const out: Bucket[] = Array.from({ length: count }, (_, i) => ({
    label: new Date(start + i * span).toLocaleDateString(locale, range === 365 ? { month: "short" } : { day: "numeric", month: "short" }),
    income: 0,
    expense: 0,
  }));
  for (const m of movs) {
    if (m.internal) continue;
    const i = Math.min(count - 1, Math.floor((+new Date(m.date) - start) / span));
    if (i < 0) continue;
    if (m.direction === "in") out[i].income += m.amount;
    else out[i].expense += m.amount;
  }
  return out;
}

function BarsChart({ data }: { data: readonly Bucket[] }) {
  const t = useTranslations("starbank");
  const { money } = useMoney();
  const max = Math.max(1, ...data.flatMap((b) => [b.income, b.expense]));
  return (
    <>
      <div className="mt-3 flex h-40 items-end gap-2 min-[1500px]:h-52">
        {data.map((b, i) => (
          <div key={i} role="img" aria-label={t("analisis.barAria", { label: b.label, inAmount: money(b.income), outAmount: money(b.expense) })} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
            <div className="flex h-full w-full items-end justify-center gap-1">
              <i className="block w-full max-w-4 rounded-t bg-sb-pos-2" style={{ height: `${(b.income / max) * 100}%`, minHeight: b.income > 0 ? 3 : 0 }} />
              <i className="block w-full max-w-4 rounded-t bg-sb-cob" style={{ height: `${(b.expense / max) * 100}%`, minHeight: b.expense > 0 ? 3 : 0 }} />
            </div>
            <small className="max-w-full truncate text-[0.6875rem] text-sb-fg-muted">{b.label}</small>
          </div>
        ))}
      </div>
      <div className="mt-3 flex gap-4 text-[0.75rem] text-sb-fg-muted">
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-sb-pos-2" />{t("analisis.in")}</span>
        <span className="inline-flex items-center gap-1.5"><i className="size-2.5 rounded-sm bg-sb-cob" />{t("analisis.out")}</span>
      </div>
    </>
  );
}

function CategoryBars({ rows, empty }: { rows: readonly CategoryTotal[]; empty: string }) {
  const t = useTranslations("starbank");
  if (rows.length === 0) return <p className="m-0 mt-3 text-[0.84375rem] text-sb-fg-muted">{empty}</p>;
  return (
    <div className="mt-3 flex flex-col gap-2.5">
      {rows.slice(0, 7).map((c) => (
        <div key={c.id} className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] items-center gap-2.5 text-[0.8125rem]">
          <span className="flex min-w-0 items-center gap-1.5 text-sb-fg-2"><Ico name={CATEGORIES[c.id].icon} size={14} /><span className="truncate">{t(CATEGORIES[c.id].labelKey)}</span></span>
          <span className="h-1.5 overflow-hidden rounded-full bg-sb-surface-3"><i className="block h-full rounded-full" style={{ width: `${Math.max(3, Math.round(c.share * 100))}%`, background: c.hex }} /></span>
          <b className="tabular-nums text-sb-fg"><Money value={c.value} /> <span className="font-medium text-sb-fg-muted">{Math.round(c.share * 100)} %</span></b>
        </div>
      ))}
    </div>
  );
}

/** Minutes since `iso`, floored; 0 for anything in the future or unparseable. */
function minutesSince(iso: string): number {
  const ms = Date.now() - +new Date(iso);
  return Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 60_000) : 0;
}

/** «Economía de Teras»: public server-wide figures, independent of the period and account picked above. */
function EconomyCard() {
  const t = useTranslations("starbank");
  const { data, isLoading, isError, refetch, isFetching } = useEconomy();
  const minutes = data ? minutesSince(data.generatedAt) : 0;
  const when = minutes < 1 ? t("analisis.eco.now") : t("analisis.eco.ago", { minutes });
  const items = data
    ? [
        { k: "circulating", v: data.circulating },
        { k: "treasury", v: data.treasury },
        { k: "escrow", v: data.marketEscrow },
        { k: "moved", v: data.movedToday },
      ]
    : [];
  return (
    <Card className="p-5 min-[1100px]:col-span-12" aria-label={t("analisis.eco.title")}>
      <H2 sub={data ? t("analisis.eco.sub", { when }) : undefined}>{t("analisis.eco.title")}</H2>
      {isLoading ? (
        <div className="mt-3 grid gap-4 min-[700px]:grid-cols-4" aria-busy="true"><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /><Skeleton className="h-16" /></div>
      ) : isError || !data ? (
        <div role="alert" className="mt-3 flex flex-wrap items-center gap-3 text-[0.84375rem] text-sb-fg-muted">
          <Ico name="alert" size={16} className="text-sb-warn" /> {t("analisis.eco.error")}
          <Button size="sm" variant="neutral" loading={isFetching} onClick={() => void refetch()}><Ico name="refresh" size={14} /> {t("common.retry")}</Button>
        </div>
      ) : (
        <dl className="m-0 mt-3 grid gap-4 min-[700px]:grid-cols-4">
          {items.map((e) => (
            <div key={e.k} className="flex flex-col gap-0.5">
              <dt className="text-[0.78125rem] text-sb-fg-muted">{t(`analisis.eco.${e.k}`)}</dt>
              <dd className="m-0"><Money value={e.v} className="font-sb-display text-[1.5rem] font-extrabold tracking-[-0.02em] text-sb-fg" /></dd>
              <dd className="m-0 text-[0.75rem] text-sb-fg-muted">{t(`analisis.eco.${e.k}Sub`)}</dd>
            </div>
          ))}
        </dl>
      )}
    </Card>
  );
}

function H2({ children, sub }: { children: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="m-0 font-sb-display text-[1rem] font-bold text-sb-fg">{children}</h2>
      {sub ? <span className="text-[0.75rem] text-sb-fg-muted">{sub}</span> : null}
    </div>
  );
}

export default function Analisis() {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const { uuid, accounts, total, isLoading, error, refetch, isFetching } = useStarBank();
  const [range, setRange] = React.useState<Range>(30);
  const [account, setAccount] = React.useState<number | "all">("all");
  const [open, setOpen] = React.useState<Movement | null>(null);

  const from = React.useMemo(() => startOfDayISO(range - 1), [range]);
  const { movements, isLoading: loadingMovs } = useMovements(uuid, accounts, { from, enabled: accounts.length > 0 });

  const picked = account === "all" ? null : accounts.find((a) => a.id === account) ?? null;
  const set = React.useMemo(
    () => (picked ? movements.filter((m) => m.raw.from === picked.id || m.raw.to === picked.id) : movements),
    [movements, picked],
  );
  const summary = React.useMemo(() => periodSummary(set), [set]);
  const series = React.useMemo(
    () => dailyBalanceSeries(set, picked ? picked.balance : total, range, picked ? { scope: picked.id } : {}),
    [set, picked, total, range],
  );
  const bars = React.useMemo(() => buckets(set, range, locale), [set, range, locale]);
  const spends = React.useMemo(() => biggestSpends(set, 5), [set]);
  const catsOut = React.useMemo(() => byCategory(set, "out"), [set]);
  const catsIn = React.useMemo(() => byCategory(set, "in"), [set]);

  if (isLoading || (accounts.length > 0 && loadingMovs && movements.length === 0)) {
    return (
      <div className="flex flex-col gap-4 px-[var(--sb-px)] py-6" aria-busy="true" aria-label={t("estados.loading")}>
        <Skeleton className="h-9 w-48" />
        <div className="grid gap-4 min-[900px]:grid-cols-3"><Skeleton className="h-24" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
        <Skeleton className="h-72" />
      </div>
    );
  }
  if (accounts.length === 0) {
    return (
      <div className="px-[var(--sb-px)] py-6">
        <Card>
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <Ico name="alert" size={26} className="text-sb-warn" />
            <b className="text-sb-fg">{error ? t("estados.errorTitle") : t("estados.gateTitle")}</b>
            <Button variant="accent" loading={isFetching} onClick={() => void refetch()}><Ico name="refresh" size={16} /> {error ? t("common.retry") : t("estados.gateRetry")}</Button>
          </div>
        </Card>
      </div>
    );
  }

  // One cell of the joined KPI strip (the canvas `.kpis`): hairlines between cells, stacked under 820 px.
  const kpi = (label: string, value: number, signed: boolean, tone: string, sub: string) => (
    <div className="flex min-w-0 flex-col gap-0.5 border-sb-border px-[1.375rem] py-4 [&+&]:border-t min-[820px]:[&+&]:border-l min-[820px]:[&+&]:border-t-0 sb-low:px-4 sb-low:py-2.5">
      <span className="text-[0.78125rem] text-sb-fg-muted">{label}</span>
      <Money value={value} signed={signed} className={cn("my-0.5 font-sb-display text-[1.875rem] font-extrabold leading-[1.1] tracking-[-0.02em] sb-low:!text-[1.5rem]", tone)} />
      <span className="text-[0.75rem] text-sb-fg-muted">{sub}</span>
    </div>
  );

  return (
    <div className="flex flex-col gap-5 px-[var(--sb-px)] py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-sb-display text-[1.75rem] font-bold tracking-[-0.02em] text-sb-fg">{t("analisis.title")}</h1>
        <Seg
          aria-label={t("analisis.range")}
          value={String(range)}
          onChange={(id) => setRange(Number(id) as Range)}
          options={RANGES.map((r) => ({ id: String(r), label: t(`analisis.r${r}`) }))}
        />
      </header>

      {accounts.length > 1 && (
        <div role="group" aria-label={t("analisis.account")} className="flex flex-wrap items-center gap-2">
          <span className="text-[0.75rem] font-semibold text-sb-fg-muted">{t("analisis.account")}</span>
          <Pill on={account === "all"} onClick={() => setAccount("all")}>{t("analisis.accountsAll")}</Pill>
          {accounts.map((a) => <Pill key={a.id} on={account === a.id} onClick={() => setAccount(a.id)}>{a.name}</Pill>)}
        </div>
      )}

      <div className="grid overflow-hidden rounded-sb-md border border-sb-border bg-sb-surface shadow-sb-1 min-[820px]:grid-cols-3">
        {kpi(t("analisis.in"), summary.income, false, "text-sb-pos", t("analisis.countSub", { count: set.filter((m) => !m.internal && m.direction === "in").length }))}
        {kpi(t("analisis.out"), summary.expense, false, "text-sb-fg", t("analisis.countSub", { count: set.filter((m) => !m.internal && m.direction === "out").length }))}
        {kpi(t("analisis.net"), summary.net, true, summary.net < 0 ? "text-sb-neg" : "text-sb-pos", t("analisis.countSub", { count: summary.count }))}
      </div>
      {summary.internal > 0 && <p className="m-0 -mt-2 text-[0.78125rem] text-sb-fg-muted">{t("movimientos.internalNote")}</p>}

      <div className="grid items-start gap-4 min-[1100px]:grid-cols-12">
        <Card className="p-5 min-[1100px]:col-span-8">
          <H2 sub={t("analisis.tapPoint")}>{picked ? t("analisis.balanceTitle") : t("analisis.balanceTitleAll")}</H2>
          <div className="pb-5"><BalanceChart series={series} /></div>
        </Card>
        <Card className="min-[1100px]:col-span-4">
          <div className="px-5 pb-2 pt-5"><H2>{t("analisis.biggest")}</H2></div>
          {spends.length > 0 ? (
            spends.map((m) => <TxRow key={m.id} movement={m} variant="compact" trailing={fmtDate(m.date, "short", locale)} onClick={setOpen} />)
          ) : (
            <p className="m-0 border-t border-sb-border px-5 py-5 text-[0.84375rem] text-sb-fg-muted">{t("analisis.noSpend")}</p>
          )}
        </Card>
        <Card className="p-5 min-[1100px]:col-span-6">
          <H2>{t("analisis.bars")}</H2>
          <BarsChart data={bars} />
        </Card>
        <Card className="p-5 min-[1100px]:col-span-6">
          <H2>{t("analisis.where")}</H2>
          <CategoryBars rows={catsOut} empty={t("analisis.noOut")} />
          <div className="mt-6"><H2>{t("analisis.from")}</H2></div>
          <CategoryBars rows={catsIn} empty={t("analisis.noIn")} />
        </Card>
        <EconomyCard />
      </div>

      {open && <TxDetail movement={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
