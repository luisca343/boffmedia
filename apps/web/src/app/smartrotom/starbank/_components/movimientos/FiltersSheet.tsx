"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { Button, Sheet } from "../ui";
import { FilterControls } from "./FilterBar";
import type { MovementFilters } from "../../_utils/movements";

/** Phone filters: the same controls in a full-height sheet, with a button that says how many movements they show. */
export function FiltersSheet({ filters, onChange, accounts, count, onClose, onClear, canClear }: {
  filters: MovementFilters;
  onChange: (next: MovementFilters) => void;
  accounts: ReadonlyArray<{ id: number; name: string }>;
  count: number;
  onClose: () => void;
  onClear: () => void;
  canClear: boolean;
}) {
  const t = useTranslations("starbank");
  return (
    <Sheet title={t("movimientos.filters")} width={420} onClose={onClose}>
      <FilterControls filters={filters} onChange={onChange} accounts={accounts} stacked />
      <div className="mt-auto flex flex-col gap-2 pt-2">
        <Button variant="gold" size="lg" onClick={onClose}>{t("movimientos.sheetShow", { count })}</Button>
        {canClear && <Button variant="ghost" onClick={onClear}>{t("common.clearFilters")}</Button>}
      </div>
    </Sheet>
  );
}
