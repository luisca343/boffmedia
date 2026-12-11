"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button, Card, Ico, useMoney } from "../ui";
import { TxRow } from "../TxRow";
import { calendarDays, dayKey } from "../../_utils/analytics";
import { fmtTime, fmtGrouped } from "../../_utils/format";
import type { Movement } from "../../_types";

/**
 * Month grid of the filtered set: per day, what came in and what went out, and a panel with
 * that day's movements. Starts on Monday. The next-month button stops at the current month.
 */
export function CalendarView({ movements, selectedId, onOpen }: { movements: readonly Movement[]; selectedId: number | null; onOpen: (m: Movement) => void }) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const { hide } = useMoney();
  const now = new Date();
  const [cursor, setCursor] = React.useState({ y: now.getFullYear(), m: now.getMonth() });
  const [picked, setPicked] = React.useState<number | null>(now.getDate());
  const days = React.useMemo(() => calendarDays(movements, cursor.y, cursor.m), [movements, cursor]);

  const first = new Date(cursor.y, cursor.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const total = new Date(cursor.y, cursor.m + 1, 0).getDate();
  const isCurrent = cursor.y === now.getFullYear() && cursor.m === now.getMonth();
  const monthLabel = first.toLocaleDateString(locale, { month: "long", year: "numeric" });
  const weekdays = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(locale, { weekday: "short" }));

  const move = (delta: number) => {
    const d = new Date(cursor.y, cursor.m + delta, 1);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
    setPicked(null);
  };
  const short = (n: number) => (hide ? "•••" : fmtGrouped(n));

  const dayRows = picked == null ? [] : movements.filter((m) => {
    const d = new Date(m.date);
    return d.getFullYear() === cursor.y && d.getMonth() === cursor.m && d.getDate() === picked;
  });
  const pickedLabel = picked == null ? "" : new Date(cursor.y, cursor.m, picked).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" });

  return (
    <div className="grid items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <Card className="p-4">
        <div className="mb-3 flex items-center gap-1">
          <h2 className="m-0 mr-auto font-sb-display text-[1.0625rem] font-bold capitalize text-sb-fg">{monthLabel}</h2>
          <Button size="sm" variant="ghost" iconOnly aria-label={t("movimientos.calPrev")} onClick={() => move(-1)}><Ico name="chevL" size={16} /></Button>
          <Button size="sm" variant="ghost" onClick={() => { setCursor({ y: now.getFullYear(), m: now.getMonth() }); setPicked(now.getDate()); }}>{t("common.today")}</Button>
          <Button size="sm" variant="ghost" iconOnly aria-label={t("movimientos.calNext")} disabled={isCurrent} onClick={() => move(1)}><Ico name="chevR" size={16} /></Button>
        </div>
        <div aria-hidden="true" className="grid grid-cols-7 gap-1 pb-1 text-center text-[0.71875rem] font-bold uppercase text-sb-fg-subtle">
          {weekdays.map((w) => <span key={w}>{w}</span>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {Array.from({ length: lead }, (_, i) => <span key={`l${i}`} />)}
          {Array.from({ length: total }, (_, i) => {
            const n = i + 1;
            const cell = days.get(n);
            const future = dayKey(new Date(cursor.y, cursor.m, n)) > dayKey(now);
            const today = isCurrent && n === now.getDate();
            const aria = t("movimientos.calDayAria", { day: new Date(cursor.y, cursor.m, n).toLocaleDateString(locale, { day: "numeric", month: "long" }), inAmount: cell && !hide ? `${fmtGrouped(cell.income)} ₽` : hide ? "•••" : "0 ₽", outAmount: cell && !hide ? `${fmtGrouped(cell.expense)} ₽` : hide ? "•••" : "0 ₽" });
            return (
              <button
                key={n}
                type="button"
                disabled={future}
                aria-label={aria}
                aria-pressed={picked === n}
                onClick={() => setPicked(n)}
                className={cn(
                  "flex min-h-[3.75rem] flex-col items-start gap-0.5 rounded-lg border p-1.5 text-left transition-colors disabled:opacity-40 min-[1500px]:min-h-[4.5rem]",
                  picked === n ? "border-sb-cob bg-sb-acc-soft" : "border-sb-border hover:bg-sb-surface-2",
                  today && picked !== n && "border-sb-gold",
                )}
              >
                <span className={cn("text-[0.78125rem] font-bold", today ? "text-sb-goldt" : "text-sb-fg-2")}>{n}</span>
                {cell && cell.income > 0 && <span className="max-w-full truncate text-[0.6875rem] font-bold tabular-nums text-sb-pos">+{short(cell.income)}</span>}
                {cell && cell.expense > 0 && <span className="max-w-full truncate text-[0.6875rem] font-semibold tabular-nums text-sb-fg-muted">−{short(cell.expense)}</span>}
              </button>
            );
          })}
        </div>
      </Card>
      <Card>
        <div className="px-4 pb-2 pt-4"><h2 className="m-0 font-sb-display text-[1rem] font-bold capitalize text-sb-fg">{picked == null ? t("movimientos.viewCal") : pickedLabel}</h2></div>
        {picked == null ? (
          <p className="m-0 border-t border-sb-border px-4 py-6 text-center text-[0.84375rem] text-sb-fg-muted">{t("movimientos.calPickDay")}</p>
        ) : dayRows.length === 0 ? (
          <p className="m-0 border-t border-sb-border px-4 py-6 text-center text-[0.84375rem] text-sb-fg-muted">{t("movimientos.calEmptyDay")}</p>
        ) : (
          dayRows.map((m) => <TxRow key={m.id} movement={m} variant="compact" trailing={fmtTime(m.date, locale)} selected={selectedId === m.id} onClick={onOpen} />)
        )}
      </Card>
    </div>
  );
}
