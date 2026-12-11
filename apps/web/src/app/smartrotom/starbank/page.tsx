"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { useRotomUsername } from "@/components/smartrotom/behavior/useRotomUuid";
import useStarBank from "./_hooks/useStarBank";
import { useMarketOrders, useMovements, usePendingFines } from "./_hooks/queries";
import { useStarBankStore } from "./_stores/useStarBankStore";
import { HeroBalance } from "./_components/dashboard/HeroBalance";
import { AccountCards } from "./_components/inicio/AccountCards";
import { Actividad } from "./_components/inicio/Actividad";
import { Bandeja } from "./_components/inicio/Bandeja";
import { Mercado } from "./_components/inicio/Mercado";
import { PendingStrip } from "./_components/inicio/PendingStrip";
import { InicioError, InicioSkeleton, NoAccountGate } from "./_components/inicio/InicioStates";
import { TxDetail } from "./_components/TxDetail";
import { dailyBalanceSeries, periodSummary, sinceLastVisit } from "./_utils/analytics";
import { isNewSince } from "./_components/TxRow";
import { buildMarket } from "./_utils/market";
import { displayName } from "./_utils/account";
import { useTranslations } from "next-intl";
import type { Movement } from "./_types";

const BASE = "/smartrotom/starbank";
const DAY = 86_400_000;
/** One 90-day read feeds the chart (last 30 days), the feed and the "último movimiento" hints. */
const WINDOW_DAYS = 90;

/** Local midnight `daysAgo` days back, as an ISO string: stable all day so the query key does not churn. */
function startOfDayISO(daysAgo: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() - daysAgo * DAY).toISOString();
}

/**
 * The player's baseline for "since your last visit". It is read once when Inicio opens; the
 * visit is marked as seen when they leave (unless they go to Movimientos to look at what is
 * new, which marks it itself), or at once with "Marcar como visto". The first visit only
 * sets the baseline.
 */
function useVisit() {
  const [baseline, setBaseline] = React.useState<number | null>(null);
  const keep = React.useRef(false);
  const ready = React.useRef(false);
  React.useEffect(() => {
    if (!ready.current) {
      ready.current = true;
      const prev = useStarBankStore.getState().lastVisitAt;
      setBaseline(prev);
      if (prev == null) useStarBankStore.getState().markSeen();
    }
    return () => {
      if (!keep.current) useStarBankStore.getState().markSeen();
    };
  }, []);
  return {
    baseline,
    keepUnseen: () => { keep.current = true; },
    markNow: () => {
      const now = Date.now();
      useStarBankStore.getState().markSeen(now);
      setBaseline(now);
    },
  };
}

export default function Inicio() {
  const t = useTranslations("starbank");
  const router = useRouter();
  const username = useRotomUsername();
  const { uuid, accounts, main, count, total, isLoading, error, refetch, isFetching } = useStarBank();
  const from = React.useMemo(() => startOfDayISO(WINDOW_DAYS - 1), []);
  const { movements, isLoading: loadingMovs } = useMovements(uuid, accounts, { from, enabled: accounts.length > 0 });
  const { data: fines = [] } = usePendingFines(uuid);
  const { data: orders } = useMarketOrders(uuid);
  const visit = useVisit();
  const [open, setOpen] = React.useState<Movement | null>(null);

  const market = React.useMemo(() => buildMarket(orders, uuid), [orders, uuid]);
  const since = React.useMemo(() => sinceLastVisit(movements, visit.baseline), [movements, visit.baseline]);
  const last30 = React.useMemo(() => {
    const cut = +new Date(startOfDayISO(29));
    return movements.filter((m) => +new Date(m.date) >= cut);
  }, [movements]);
  const series = React.useMemo(() => dailyBalanceSeries(last30, total, 30), [last30, total]);
  const summary = React.useMemo(() => periodSummary(last30), [last30]);
  const lastMovementAt = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const m of movements) {
      for (const id of new Set([m.raw.from, m.raw.to])) {
        const ts = +new Date(m.date);
        if (accounts.some((a) => a.id === id) && (map.get(id) ?? 0) < ts) map.set(id, ts);
      }
    }
    return map;
  }, [movements, accounts]);

  if (isLoading || (accounts.length > 0 && loadingMovs && movements.length === 0)) return <InicioSkeleton />;
  if (error && accounts.length === 0) return <InicioError onRetry={() => void refetch()} retrying={isFetching} />;
  if (accounts.length === 0) return <NoAccountGate onRetry={() => void refetch()} retrying={isFetching} />;

  const newCount = movements.filter((m) => !m.internal && isNewSince(m, visit.baseline)).length;
  const finesTotal = fines.reduce((s, f) => s + f.amount, 0);
  const welcome = movements.length === 1;
  const hasMarket = market.items.length > 0;

  return (
    <div className="flex flex-col gap-6 px-[var(--sb-px)] py-6 sb-low:gap-3.5 sb-low:py-3">
      <HeroBalance
        name={displayName(username ?? main?.name ?? "")}
        total={total}
        count={count}
        series={series}
        summary={summary}
        since={since}
        welcome={welcome}
        onSeeMovements={() => { visit.keepUnseen(); router.push(`${BASE}/transacciones`); }}
        onMarkSeen={visit.markNow}
      />

      <PendingStrip
        deposit={{ amount: market.enDeposito, count: market.enDepositoCount }}
        collect={{ amount: market.porCobrar, count: market.porCobrarCount }}
        toPay={{ amount: finesTotal, count: fines.length }}
      />

      <AccountCards accounts={accounts} lastMovementAt={lastMovementAt} />

      <div className="grid items-start gap-6 min-[1100px]:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] min-[1900px]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <Actividad
          movements={movements}
          lastVisitAt={visit.baseline}
          newCount={newCount}
          selectedId={open?.id ?? null}
          onOpen={setOpen}
          empty={t("estados.newEmpty")}
        />
        <div className="flex min-w-0 flex-col gap-6 min-[1900px]:contents">
          <Bandeja uuid={uuid} fines={fines} main={main} />
          {hasMarket && <Mercado items={market.items} sellerHref={`/smartrotom/wigglypop/vendedor/${uuid}`} />}
        </div>
      </div>

      {open && <TxDetail movement={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
