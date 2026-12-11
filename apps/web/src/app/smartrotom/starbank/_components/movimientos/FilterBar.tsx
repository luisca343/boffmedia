"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button, Ico, Input, Seg } from "../ui";
import { CATEGORIES, type CategoryId } from "../../_utils/categories";
import { hasActiveFilters, type MovementFilters, type PeriodFilter } from "../../_utils/movements";

export type MovView = "list" | "cal";

export function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[0.78125rem] font-semibold transition-colors",
        on ? "border-sb-cob bg-sb-acc-soft text-sb-acc" : "border-sb-border-strong bg-sb-surface text-sb-fg-2 hover:bg-sb-surface-2",
      )}
    >
      {children}
    </button>
  );
}

const PERIOD_IDS = ["p7", "p30", "p90", "pAll", "pDates"] as const;
type PeriodId = (typeof PERIOD_IDS)[number];

function periodId(p: PeriodFilter): PeriodId {
  if (p.kind === "all") return "pAll";
  if (p.kind === "range") return "pDates";
  return p.days === 7 ? "p7" : p.days === 90 ? "p90" : "p30";
}

function periodFrom(id: string, prev: PeriodFilter): PeriodFilter {
  switch (id) {
    case "p7": return { kind: "days", days: 7 };
    case "p30": return { kind: "days", days: 30 };
    case "p90": return { kind: "days", days: 90 };
    case "pAll": return { kind: "all" };
    default: return prev.kind === "range" ? prev : { kind: "range" };
  }
}

/**
 * Periodo, Sentido, Cuenta and Categoría. Used inline on wide screens and inside the
 * "Filtros" sheet on phones; the filters themselves live in the page (and its URL).
 */
export function FilterControls({ filters, onChange, accounts, stacked = false, showAccountCategory = true, extraRowsClassName }: {
  filters: MovementFilters;
  onChange: (next: MovementFilters) => void;
  accounts: ReadonlyArray<{ id: number; name: string }>;
  /** Sheet layout: one control per row with a label above it. */
  stacked?: boolean;
  showAccountCategory?: boolean;
  /** Extra classes for the Cuenta and Categoría rows (the low window folds them behind «Más filtros»). */
  extraRowsClassName?: string;
}) {
  const t = useTranslations("starbank");
  const pid = periodId(filters.period);
  const range = filters.period.kind === "range" ? filters.period : null;
  const set = (patch: Partial<MovementFilters>) => onChange({ ...filters, ...patch });
  const group = (label: string, children: React.ReactNode) => (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-2", stacked && "flex-col items-stretch gap-1.5")}>
      {stacked && <span className="text-[0.75rem] font-semibold text-sb-fg-muted">{label}</span>}
      {children}
    </div>
  );
  return (
    <div className={cn("flex flex-col gap-3", !stacked && "gap-2.5")}>
      <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2.5", stacked && "flex-col items-stretch gap-4")}>
        {group(t("movimientos.period"), (
          <>
            <Seg
              aria-label={t("movimientos.period")}
              size="sm"
              value={pid}
              onChange={(id) => set({ period: periodFrom(id, filters.period) })}
              options={PERIOD_IDS.map((id) => ({ id, label: t(`movimientos.${id}`) }))}
              className={stacked ? "w-full [&>button]:flex-1 [&>button]:justify-center" : undefined}
            />
            {range && (
              <div className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-sb-fg-muted">
                <label htmlFor="sb-d1">{t("common.from")}</label>
                <Input id="sb-d1" size="sm" type="date" className="w-auto" value={range.from ?? ""} onChange={(e) => set({ period: { kind: "range", from: e.target.value || undefined, to: range.to } })} />
                <label htmlFor="sb-d2">{t("common.until")}</label>
                <Input id="sb-d2" size="sm" type="date" className="w-auto" value={range.to ?? ""} onChange={(e) => set({ period: { kind: "range", from: range.from, to: e.target.value || undefined } })} />
              </div>
            )}
          </>
        ))}
        {group(t("movimientos.direction"), (
          <Seg
            aria-label={t("movimientos.direction")}
            size="sm"
            value={filters.direction}
            onChange={(id) => set({ direction: id as MovementFilters["direction"] })}
            options={[{ id: "all", label: t("movimientos.dirAll") }, { id: "in", label: t("movimientos.dirIn") }, { id: "out", label: t("movimientos.dirOut") }]}
            className={stacked ? "w-full [&>button]:flex-1 [&>button]:justify-center" : undefined}
          />
        ))}
      </div>
      {showAccountCategory && accounts.length > 1 && (
        <div role="group" aria-label={t("common.account")} className={cn("flex flex-wrap items-center gap-2", extraRowsClassName)}>
          <span className="text-[0.75rem] font-semibold text-sb-fg-muted">{t("common.account")}</span>
          <Pill on={filters.account === "all"} onClick={() => set({ account: "all" })}>{t("movimientos.accAll")}</Pill>
          {accounts.map((a) => <Pill key={a.id} on={filters.account === a.id} onClick={() => set({ account: a.id })}>{a.name}</Pill>)}
        </div>
      )}
      {showAccountCategory && (
        <div role="group" aria-label={t("movimientos.category")} className={cn("flex flex-wrap items-center gap-2", extraRowsClassName)}>
          <span className="text-[0.75rem] font-semibold text-sb-fg-muted">{t("movimientos.category")}</span>
          <Pill on={filters.category === "all"} onClick={() => set({ category: "all" })}>{t("movimientos.catAll")}</Pill>
          {(Object.keys(CATEGORIES) as CategoryId[]).map((id) => (
            <Pill key={id} on={filters.category === id} onClick={() => set({ category: id })}>{t(CATEGORIES[id].labelKey)}</Pill>
          ))}
        </div>
      )}
    </div>
  );
}

/** How many filters differ from the defaults (the number on the phone "Filtros" button). */
export function activeFilterCount(f: MovementFilters): number {
  return (f.period.kind !== "days" || f.period.days !== 30 ? 1 : 0) + (f.direction !== "all" ? 1 : 0) + (f.account !== "all" ? 1 : 0) + (f.category !== "all" ? 1 : 0);
}

/** The header of Movimientos: title, Lista/Calendario, search, Filtros (phone), page actions, and the desktop filter rows. */
export function FilterBar({ filters, onChange, accounts, view, onView, q, onQ, onOpenSheet, chips, onDropChip, actions }: {
  filters: MovementFilters;
  onChange: (next: MovementFilters) => void;
  accounts: ReadonlyArray<{ id: number; name: string }>;
  view: MovView;
  onView: (v: MovView) => void;
  /** The search box text (kept by the page, written to the URL after a pause). */
  q: string;
  onQ: (q: string) => void;
  onOpenSheet: () => void;
  /** Active filters as chips with their "drop" action. */
  chips: ReadonlyArray<{ key: string; label: string }>;
  onDropChip: (key: string) => void;
  /** Page actions at the end of the title row (Exportar). */
  actions?: React.ReactNode;
}) {
  const t = useTranslations("starbank");
  const [more, setMore] = React.useState(false);
  const n = activeFilterCount(filters);
  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="m-0 mr-auto font-sb-display text-[1.75rem] font-bold tracking-[-0.02em] text-sb-fg">{t("movimientos.title")}</h1>
        <Seg
          aria-label={t("movimientos.view")}
          value={view}
          onChange={(id) => onView(id as MovView)}
          options={[{ id: "list", label: t("movimientos.viewList") }, { id: "cal", label: t("movimientos.viewCal") }]}
        />
        <div className="relative min-w-[11rem] max-w-80 flex-1">
          <Ico name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sb-fg-muted" />
          <Input type="search" className="pl-9" aria-label={t("movimientos.searchLabel")} placeholder={t("movimientos.searchPlaceholder")} value={q} onChange={(e) => onQ(e.target.value)} />
        </div>
        <Button variant="neutral" className="min-[700px]:hidden" aria-haspopup="dialog" onClick={onOpenSheet}>
          <Ico name="filter" size={16} /> {n > 0 ? t("movimientos.filtersActive", { count: n }) : t("movimientos.filters")}
        </Button>
        {actions}
      </header>

      {chips.length > 0 && (
        <div role="group" aria-label={t("movimientos.activeFilters")} className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <button key={c.key} type="button" aria-label={t("movimientos.dropFilter", { name: c.label })} onClick={() => onDropChip(c.key)}
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-sb-cob bg-sb-acc-soft px-3 text-[0.78125rem] font-semibold text-sb-acc">
              {c.label} <Ico name="x" size={12} />
            </button>
          ))}
        </div>
      )}

      {/* From 700 px every filter is inline, as in the canvas. Only the low game window (854 × 480)
          folds Cuenta and Categoría behind «Más filtros», so the list starts on the first screen. */}
      <div className="hidden flex-col gap-2.5 min-[700px]:flex">
        <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1"><FilterControls filters={filters} onChange={onChange} accounts={accounts} extraRowsClassName={more ? undefined : "sb-low:hidden"} /></div>
          <Button size="sm" variant="neutral" className="hidden sb-low:inline-flex" aria-expanded={more} onClick={() => setMore((v) => !v)}>
            {more ? t("movimientos.filtersLess") : t("movimientos.filtersMore")}
          </Button>
        </div>
      </div>
    </div>
  );
}

export { hasActiveFilters };
