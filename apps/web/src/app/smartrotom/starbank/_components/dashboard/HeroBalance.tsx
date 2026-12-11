"use client";
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button, Card, Ico, Money, useMoney } from "../ui";
import { fmtAgo, fmtDate, fmtGrouped, MASKED_MONEY } from "../../_utils/format";
import type { DayBalance, PeriodSummary, SinceLastVisit } from "../../_utils/analytics";

const BASE = "/smartrotom/starbank";

/** SVG box of the chart; the line is drawn in these units and stretched to the panel. */
const W = 1000;
const H = 300;

function BalanceChart({ series }: { series: readonly DayBalance[] }) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const { hide } = useMoney();

  const geo = React.useMemo(() => {
    if (series.length < 2) return null;
    const vals = series.map((d) => d.balance);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const range = max - min || 1;
    const pts = series.map((d, i) => ({ x: (i / (series.length - 1)) * W, y: H - 24 - ((d.balance - min) / range) * (H - 60), d }));
    const line = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const area = `${line} L${W},${H} L0,${H} Z`;
    // The biggest one-day drop gets a marker and a note on its own surface, never on the line.
    let drop: (typeof pts)[number] | null = null;
    for (const p of pts) if (p.d.delta < 0 && (!drop || p.d.delta < drop.d.delta)) drop = p;
    return { pts, line, area, drop, min, max };
  }, [series]);

  if (!geo) return null;
  const pct = (v: number, of: number) => `${((v / of) * 100).toFixed(2)}%`;
  const last = geo.pts[geo.pts.length - 1];
  const yTick = (v: number) => (hide ? MASKED_MONEY : `${fmtGrouped(v)} ₽`);

  return (
    <>
      <div aria-hidden="true" className="relative mt-1.5 h-[7.5rem] min-[1500px]:h-36">
        {[0, 1].map((i) => {
          const y = i === 0 ? 14 : H - 24;
          const v = i === 0 ? geo.max : geo.min;
          return (
            <React.Fragment key={i}>
              <div className="absolute inset-x-0 border-t border-dashed border-sb-border" style={{ top: pct(y, H) }} />
              <span className="absolute left-0 -translate-y-[125%] text-[0.71875rem] tabular-nums text-sb-fg-muted" style={{ top: pct(y, H) }}>{yTick(v)}</span>
            </React.Fragment>
          );
        })}
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full">
          <path d={geo.area} className="fill-sb-cob/10" />
          <path d={geo.line} className="fill-none stroke-sb-cob" strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {geo.drop && (
          <span className="absolute size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sb-surface ring-2 ring-sb-cob" style={{ left: pct(geo.drop.x, W), top: pct(geo.drop.y, H) }} />
        )}
        <span className="absolute size-[11px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sb-gold ring-4 ring-sb-surface" style={{ left: pct(last.x, W), top: pct(last.y, H) }} />
      </div>
      <div aria-hidden="true" className="mt-1 flex justify-between text-[0.71875rem] text-sb-fg-muted">
        <span>{fmtDate(`${series[0].day}T00:00:00`, "short", locale)}</span>
        <span>{t("inicio.chartToday")}</span>
      </div>
      {geo.drop && (
        <p className="m-0 mt-2 inline-flex w-fit max-w-full items-center gap-1.5 self-start rounded-md bg-sb-surface-3 px-2.5 py-1 text-[0.75rem] text-sb-fg-2">
          <b className="capitalize">{fmtDate(`${geo.drop.d.day}T00:00:00`, "short", locale)}</b> · {t("inicio.biggestDrop", { amount: hide ? MASKED_MONEY : `${fmtGrouped(geo.drop.d.delta)} ₽` })}
        </p>
      )}
    </>
  );
}

/**
 * Inicio's top band: the greeting and the sum of ALL the player's accounts on the left,
 * the last 30 days of that total on the right (Entradas / Salidas / Resultado under it).
 */
export function HeroBalance({ name, total, count, series, summary, since, welcome, onSeeMovements, onMarkSeen }: {
  name: string;
  /** Sum of every account balance. */
  total: number;
  count: number;
  series: readonly DayBalance[];
  /** Over the whole 30-day set, moves between own accounts excluded. */
  summary: PeriodSummary;
  since: SinceLastVisit | null;
  /** The very first movement is Teras' welcome gift. */
  welcome: boolean;
  onSeeMovements: () => void;
  onMarkSeen: () => void;
}) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const today = new Date().toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });
  const showSince = since && since.count > 0;

  return (
    <section aria-label={t("shell.nav.inicio")} className="grid gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <div className="flex min-w-0 flex-col justify-between gap-5 rounded-sb-lg bg-gradient-to-br from-sb-nav-1 via-sb-nav-2 to-sb-nav-3 p-6 text-white shadow-sb-2">
        <div className="min-w-0">
          <p className="m-0 text-[0.84375rem] text-white/75">{t("inicio.greeting", { name, date: today })}</p>
          <p className="m-0 mt-3 text-[0.875rem] font-semibold text-white/85">{count > 1 ? t("inicio.available", { count }) : t("inicio.availableOne")}</p>
          <p className="m-0 mt-1 flex items-baseline gap-2.5 whitespace-nowrap font-sb-display text-[2.75rem] font-extrabold leading-none tracking-[-0.045em] min-[700px]:text-[3.5rem] min-[1500px]:text-[4.25rem]">
            <Money value={total} />
          </p>
          {showSince && (
            <p className="m-0 mt-3 flex flex-wrap items-baseline gap-x-1 gap-y-1 text-[0.84375rem] text-white/85">
              <b className={cn("tabular-nums", since.net < 0 ? "text-[#ffb4a8]" : "text-sb-pos-2")}><Money value={since.net} signed /></b>
              {t("inicio.sinceVisit")}
              <span>{t("inicio.sinceWhen", { when: fmtAgo(new Date(since.since), Date.now(), locale) })}</span>
              <span className="flex w-full flex-wrap gap-x-4">
                <button type="button" onClick={onSeeMovements} className="font-semibold text-sb-gold underline-offset-2 hover:underline">{t("inicio.seeMovements", { count: since.count })}</button>
                <button type="button" onClick={onMarkSeen} className="font-semibold text-sb-gold underline-offset-2 hover:underline">{t("inicio.markSeen")}</button>
              </span>
            </p>
          )}
          {welcome && <p className="m-0 mt-3 text-[0.84375rem] text-white/85">{t("estados.newWelcome")}</p>}
        </div>
        <div role="group" aria-label={t("inicio.actions")} className="flex flex-wrap gap-2.5">
          <Button variant="solid" href={`${BASE}/enviar`}><Ico name="send" size={16} /> {t("inicio.send")}</Button>
          <Button variant="glass" href={`${BASE}/enviar?modo=pedir`}><Ico name="arrD" size={16} /> {t("inicio.ask")}</Button>
          <Button variant="glass" href={`${BASE}/enviar?modo=dividir`}><Ico name="users" size={16} /> {t("inicio.split")}</Button>
          <Button variant="glass" href={`${BASE}/enviar?modo=mover`}><Ico name="arrows" size={16} /> {t("inicio.move")}</Button>
        </div>
      </div>

      <Card className="gap-0 p-5" aria-label={t("inicio.last30")}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="m-0 font-sb-display text-[1.0625rem] font-bold text-sb-fg">{t("inicio.last30")}</h2>
            <span className="text-[0.78125rem] text-sb-fg-muted">{t("inicio.last30Sub")}</span>
          </div>
          <Link href={`${BASE}/graficas`} className="text-[0.8125rem] font-semibold text-sb-acc hover:underline">{t("inicio.seeInsights")}</Link>
        </div>
        <div className="mt-3 flex flex-1 flex-col"><BalanceChart series={series} /></div>
        <dl className="m-0 mt-4 grid grid-cols-3 gap-3 border-t border-sb-border pt-3.5">
          <div><dt className="text-[0.75rem] text-sb-fg-muted">{t("inicio.in")}</dt><dd className="m-0 text-[1rem] font-extrabold tabular-nums text-sb-pos"><Money value={summary.income} /></dd></div>
          <div><dt className="text-[0.75rem] text-sb-fg-muted">{t("inicio.out")}</dt><dd className="m-0 text-[1rem] font-extrabold tabular-nums text-sb-fg"><Money value={summary.expense} /></dd></div>
          <div><dt className="text-[0.75rem] text-sb-fg-muted">{t("inicio.result")}</dt><dd className={cn("m-0 text-[1rem] font-extrabold tabular-nums", summary.net < 0 ? "text-sb-neg" : "text-sb-pos")}><Money value={summary.net} signed /></dd></div>
        </dl>
      </Card>
    </section>
  );
}
