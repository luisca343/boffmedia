"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Button, Card, Ico } from "../ui";
import { TxRow, isNewSince } from "../TxRow";
import type { Page } from "../../_utils/movements";
import type { Movement } from "../../_types";

/** One page (Anterior / Siguiente) of the in-memory filtered set, with its header row. */
export function MovementList({ page, onPage, lastVisitAt, selectedId, onOpen, onClear, docked = false }: {
  page: Page<Movement>;
  onPage: (p: number) => void;
  lastVisitAt: number | null;
  selectedId: number | null;
  onOpen: (m: Movement) => void;
  onClear: () => void;
  /** The receipt is docked beside the list: Cuenta and Saldo wait for 1900 px. */
  docked?: boolean;
}) {
  const t = useTranslations("starbank");
  if (page.total === 0) {
    return (
      <Card>
        <div className="flex flex-col items-center gap-2.5 px-6 py-12 text-center">
          <Ico name="search" size={24} className="text-sb-fg-muted" />
          <b className="text-[1rem] text-sb-fg">{t("movimientos.emptyTitle")}</b>
          <p className="m-0 text-[0.84375rem] text-sb-fg-muted">{t("movimientos.emptyBody")}</p>
          <Button variant="neutral" onClick={onClear}>{t("common.clearFilters")}</Button>
        </div>
      </Card>
    );
  }
  return (
    <Card>
      <div aria-hidden="true" className={cn("hidden grid-cols-[5.5rem_minmax(0,1fr)_9rem_8.5rem] gap-x-3.5 px-[var(--sb-px)] pb-2 pt-3 text-[0.75rem] font-semibold text-sb-fg-muted min-[700px]:grid", docked ? "min-[1900px]:grid-cols-[5.5rem_minmax(0,1fr)_9rem_9rem_8.5rem_7rem]" : "min-[1100px]:grid-cols-[5.5rem_minmax(0,1fr)_9rem_9rem_8.5rem_7rem]")}>
        <span>{t("movimientos.colDate")}</span>
        <span>{t("movimientos.colMovement")}</span>
        <span>{t("movimientos.colCategory")}</span>
        <span className={cn("hidden", docked ? "min-[1900px]:block" : "min-[1100px]:block")}>{t("movimientos.colAccount")}</span>
        <span className="text-right">{t("movimientos.colAmount")}</span>
        <span className={cn("hidden text-right", docked ? "min-[1900px]:block" : "min-[1100px]:block")}>{t("movimientos.colBalance")}</span>
      </div>
      <div>
        {page.items.map((m) => (
          <TxRow key={m.id} movement={m} isNew={isNewSince(m, lastVisitAt)} selected={selectedId === m.id} onClick={onOpen} docked={docked} />
        ))}
      </div>
      <div className="flex items-center gap-2 border-t border-sb-border px-[var(--sb-px)] py-3">
        <span className="text-[0.8125rem] tabular-nums text-sb-fg-muted">{t("movimientos.page", { page: page.page + 1, pages: page.pages })}</span>
        <span className="flex-1" />
        <Button size="sm" variant="neutral" disabled={page.page === 0} onClick={() => onPage(page.page - 1)}><Ico name="chevL" size={14} /> {t("common.previous")}</Button>
        <Button size="sm" variant="neutral" disabled={page.page >= page.pages - 1} onClick={() => onPage(page.page + 1)}>{t("common.next")} <Ico name="chevR" size={14} /></Button>
      </div>
    </Card>
  );
}
