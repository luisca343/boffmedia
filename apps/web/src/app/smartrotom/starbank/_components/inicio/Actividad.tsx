"use client";
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "../ui";
import { TxRow, isNewSince } from "../TxRow";
import { groupByDay } from "../../_utils/analytics";
import { dayLabel } from "../../_utils/format";
import type { Movement } from "../../_types";

const BASE = "/smartrotom/starbank";
const SHOWN = 12;

/**
 * Latest movements grouped by day. Rows that arrived after the last visit carry a gold bar,
 * and a line marks where the ones the player had already seen start.
 */
export function Actividad({ movements, lastVisitAt, newCount, selectedId, onOpen, empty }: {
  movements: readonly Movement[];
  lastVisitAt: number | null;
  newCount: number;
  selectedId: number | null;
  onOpen: (m: Movement) => void;
  /** Words for "nothing yet" (a new player gets the welcome copy). */
  empty: string;
}) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const { groups, seenFromId } = React.useMemo(() => groupByDay(movements.slice(0, SHOWN), lastVisitAt), [movements, lastVisitAt]);
  const label = (date: string) => {
    const d = dayLabel(date, Date.now(), locale);
    return d.kind === "today" ? t("common.today") : d.kind === "yesterday" ? t("common.yesterday") : d.text;
  };
  return (
    <section aria-label={t("inicio.activity")} className="flex min-w-0 flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <h2 className="m-0 font-sb-display text-[1.0625rem] font-bold text-sb-fg">{t("inicio.activity")}</h2>
        {newCount > 0 && <span className="text-[0.8125rem] font-semibold text-sb-goldt">{t("inicio.activityNew", { count: newCount })}</span>}
        <span className="flex-1" />
        <Link href={`${BASE}/transacciones`} className="text-[0.8125rem] font-semibold text-sb-acc hover:underline">{t("inicio.seeAllActivity")}</Link>
      </div>
      <Card className="p-1.5">
        {groups.map((g) => (
          <div key={g.key}>
            <p className="m-0 px-3 pb-1 pt-2.5 text-[0.78125rem] font-bold capitalize text-sb-fg-muted">{label(g.date)}</p>
            {g.items.map((m) => (
              <React.Fragment key={m.id}>
                {seenFromId === m.id && (
                  <p aria-hidden="true" className="m-0 flex items-center gap-3 px-3 py-1.5 text-[0.71875rem] font-semibold text-sb-fg-subtle before:h-px before:flex-1 before:bg-sb-border-strong after:h-px after:flex-1 after:bg-sb-border-strong">
                    <span>{t("inicio.seenDivider")}</span>
                  </p>
                )}
                <TxRow movement={m} variant="feed" isNew={isNewSince(m, lastVisitAt)} selected={selectedId === m.id} onClick={onOpen} />
              </React.Fragment>
            ))}
          </div>
        ))}
        {movements.length === 0 && <p className="m-0 px-5 py-8 text-center text-[0.875rem] text-sb-fg-muted">{empty}</p>}
      </Card>
    </section>
  );
}
