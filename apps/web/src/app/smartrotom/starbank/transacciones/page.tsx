"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import useStarBank from "../_hooks/useStarBank";
import { useMovements } from "../_hooks/queries";
import { useStarBankStore } from "../_stores/useStarBankStore";
import { Skeleton, Card, Button, Ico, toast } from "../_components/ui";
import { FilterBar, type MovView } from "../_components/movimientos/FilterBar";
import { FiltersSheet } from "../_components/movimientos/FiltersSheet";
import { MovementList } from "../_components/movimientos/MovementList";
import { CalendarView } from "../_components/movimientos/CalendarView";
import { PeriodSummary, SummaryLine } from "../_components/movimientos/PeriodSummary";
import { csvFilename, downloadCsv, movementsToCsv } from "../_utils/csv";
import { TxDetail, useReceiptDock } from "../_components/TxDetail";
import { isNewSince } from "../_components/TxRow";
import { CATEGORIES, type CategoryId } from "../_utils/categories";
import { periodSummary } from "../_utils/analytics";
import { DEFAULT_FILTERS, filterMovements, hasActiveFilters, pageOf, periodBounds, type MovementFilters, type PeriodFilter } from "../_utils/movements";
import type { Movement } from "../_types";

const PAGE_SIZE = 20;

// ── filters <-> URL ─────────────────────────────────────────────────────────

function parseFilters(sp: URLSearchParams): MovementFilters {
  const p = sp.get("p");
  let period: PeriodFilter = DEFAULT_FILTERS.period;
  if (p === "7" || p === "90") period = { kind: "days", days: Number(p) as 7 | 90 };
  else if (p === "all") period = { kind: "all" };
  else if (p === "range") period = { kind: "range", from: sp.get("from") || undefined, to: sp.get("to") || undefined };
  const dir = sp.get("dir");
  const cuenta = Number(sp.get("cuenta"));
  const cat = sp.get("cat");
  return {
    period,
    direction: dir === "in" || dir === "out" ? dir : "all",
    account: Number.isFinite(cuenta) && cuenta > 0 ? cuenta : "all",
    category: cat && cat in CATEGORIES ? (cat as CategoryId) : "all",
    q: sp.get("q") ?? "",
  };
}

function filtersToParams(f: MovementFilters, view: MovView): URLSearchParams {
  const sp = new URLSearchParams();
  if (view === "cal") sp.set("view", "cal");
  if (f.period.kind === "days" && f.period.days !== 30) sp.set("p", String(f.period.days));
  if (f.period.kind === "all") sp.set("p", "all");
  if (f.period.kind === "range") {
    sp.set("p", "range");
    if (f.period.from) sp.set("from", f.period.from);
    if (f.period.to) sp.set("to", f.period.to);
  }
  if (f.direction !== "all") sp.set("dir", f.direction);
  if (f.account !== "all") sp.set("cuenta", String(f.account));
  if (f.category !== "all") sp.set("cat", f.category);
  if (f.q.trim()) sp.set("q", f.q.trim());
  return sp;
}

/** The period as a server range, rounded to local midnight so the query key is stable all day. */
function fetchRange(p: PeriodFilter): { from?: string; to?: string } {
  const b = periodBounds(p, Date.now());
  const day = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.toISOString(); };
  return { from: b.from != null ? day(b.from) : undefined, to: b.to != null ? new Date(b.to).toISOString() : undefined };
}

function Skel() {
  return (
    <div className="flex flex-col gap-4 px-[var(--sb-px)] py-6" aria-busy="true">
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-9 w-full max-w-[40rem]" />
      <Card className="gap-3 p-4">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</Card>
    </div>
  );
}

function Movimientos() {
  const t = useTranslations("starbank");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { uuid, accounts, isLoading: loadingAccounts } = useStarBank();

  const view: MovView = sp.get("view") === "cal" ? "cal" : "list";
  const filters = React.useMemo(() => parseFilters(new URLSearchParams(sp.toString())), [sp]);
  const [q, setQ] = React.useState(filters.q);
  const [page, setPage] = React.useState(0);
  const [sheet, setSheet] = React.useState(false);
  const [open, setOpen] = React.useState<Movement | null>(null);
  // Canvas: from 1100 px the receipt docks at the right of the list instead of covering it.
  const dock = useReceiptDock();
  const docked = dock && open != null;

  // What was "seen" when the player came in; the visit is marked seen when they leave.
  const [baseline] = React.useState(() => useStarBankStore.getState().lastVisitAt);
  React.useEffect(() => () => useStarBankStore.getState().markSeen(), []);

  const replace = React.useCallback((f: MovementFilters, v: MovView) => {
    const qs = filtersToParams(f, v).toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    setPage(0);
  }, [router, pathname]);

  // The search box writes to the URL after a pause, not on every keystroke.
  React.useEffect(() => {
    if (q === filters.q) return;
    const id = window.setTimeout(() => replace({ ...filters, q }, view), 300);
    return () => window.clearTimeout(id);
  }, [q, filters, view, replace]);

  const range = React.useMemo(() => fetchRange(filters.period), [filters.period]);
  const { movements, isLoading, isError, refetch } = useMovements(uuid, accounts, { ...range, enabled: accounts.length > 0 });

  const filtered = React.useMemo(() => filterMovements(movements, filters), [movements, filters]);
  const summary = React.useMemo(() => periodSummary(filtered), [filtered]);
  const pg = pageOf(filtered, page, PAGE_SIZE);
  const hasNew = filtered.some((m) => isNewSince(m, baseline));
  const active = hasActiveFilters(filters);

  const chips = React.useMemo(() => {
    const out: Array<{ key: string; label: string }> = [];
    const p = filters.period;
    if (p.kind === "days" && p.days !== 30) out.push({ key: "period", label: t(`movimientos.p${p.days}`) });
    if (p.kind === "all") out.push({ key: "period", label: t("movimientos.pAll") });
    if (p.kind === "range") out.push({ key: "period", label: [p.from, p.to].filter(Boolean).join(" – ") || t("movimientos.pDates") });
    if (filters.direction !== "all") out.push({ key: "dir", label: filters.direction === "in" ? t("movimientos.dirIn") : t("movimientos.dirOut") });
    if (filters.account !== "all") out.push({ key: "account", label: accounts.find((a) => a.id === filters.account)?.name ?? t("movimientos.archivedAccount") });
    if (filters.category !== "all") out.push({ key: "cat", label: t(CATEGORIES[filters.category].labelKey) });
    return out;
  }, [filters, accounts, t]);

  const drop = (key: string) => {
    const next = { ...filters };
    if (key === "period") next.period = DEFAULT_FILTERS.period;
    if (key === "dir") next.direction = "all";
    if (key === "account") next.account = "all";
    if (key === "cat") next.category = "all";
    replace(next, view);
  };
  const exportCsv = () => {
    if (filtered.length === 0) return;
    const labels = {
      ref: t("movimientos.csv.ref"), date: t("movimientos.csv.date"), account: t("movimientos.csv.account"), counterparty: t("movimientos.csv.counterparty"),
      concept: t("movimientos.csv.concept"), kind: t("movimientos.csv.kind"), amount: t("movimientos.csv.amount"), balance: t("movimientos.csv.balance"),
      in: t("movimientos.csv.in"), out: t("movimientos.csv.out"), internal: t("movimientos.csv.internal"),
    };
    downloadCsv(csvFilename(filtered), movementsToCsv(filtered, labels));
    toast(t("movimientos.exportDone", { count: filtered.length }));
  };
  const clear = () => { setQ(""); replace(DEFAULT_FILTERS, view); };

  if (loadingAccounts || (isLoading && accounts.length > 0)) return <Skel />;
  if (isError) {
    return (
      <div className="px-[var(--sb-px)] py-6">
        <Card>
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <Ico name="alert" size={26} className="text-sb-warn" />
            <b className="text-sb-fg">{t("movimientos.error")}</b>
            <Button variant="accent" onClick={() => void refetch()}><Ico name="refresh" size={16} /> {t("common.retry")}</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-full items-start">
      <div className="flex min-w-0 flex-1 flex-col gap-4 py-6">
        <div className="px-[var(--sb-px)]">
          <FilterBar
            filters={filters}
            onChange={(f) => replace(f, view)}
            accounts={accounts}
            view={view}
            onView={(v) => replace(filters, v)}
            q={q}
            onQ={setQ}
            onOpenSheet={() => setSheet(true)}
            chips={chips}
            onDropChip={drop}
            actions={
              <Button variant="neutral" aria-label={t("movimientos.exportAria")} disabled={filtered.length === 0} onClick={exportCsv}>
                <Ico name="download" size={16} /> {t("common.export")}
              </Button>
            }
          />
        </div>

        {view === "list" ? (
          <>
            <SummaryLine summary={summary} hasNew={hasNew} canClear={active} onClear={clear} />
            {/* With the receipt docked, the list takes the room the side summary had (canvas `.dock`). */}
            <div className={docked ? "px-[var(--sb-px)]" : "grid items-start gap-4 px-[var(--sb-px)] min-[1100px]:grid-cols-[minmax(0,1fr)_19rem]"}>
              <MovementList page={pg} onPage={setPage} lastVisitAt={baseline} selectedId={open?.id ?? null} onOpen={setOpen} onClear={clear} docked={docked} />
              {!docked && <PeriodSummary summary={summary} movements={filtered} />}
            </div>
          </>
        ) : (
          <div className="px-[var(--sb-px)]">
            <CalendarView movements={filtered} selectedId={open?.id ?? null} onOpen={setOpen} />
          </div>
        )}

        {sheet && (
          <FiltersSheet
            filters={filters}
            onChange={(f) => replace(f, view)}
            accounts={accounts}
            count={filtered.length}
            onClose={() => setSheet(false)}
            onClear={clear}
            canClear={active}
          />
        )}
        {open && !dock && <TxDetail movement={open} onClose={() => setOpen(null)} />}
      </div>
      {open && dock && <TxDetail key={open.id} docked movement={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function MovimientosPage() {
  return (
    <React.Suspense fallback={<Skel />}>
      <Movimientos />
    </React.Suspense>
  );
}
