"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { useMoney } from "../ui";
import { Pill } from "../movimientos/FilterBar";
import { LIMIT_PRESETS } from "../../_utils/shared";

/**
 * The daily limit a member can pay from a shared account: three amounts, or «Sin límite»
 * (null: no daily cap, an explicit choice of the Titular).
 */
export function LimitPills({ value, onChange, ariaLabel }: { value: number | null; onChange: (limit: number | null) => void; ariaLabel: string }) {
  const t = useTranslations("starbank");
  const { money } = useMoney();
  return (
    <div>
      <div role="group" aria-label={ariaLabel} className="flex flex-wrap gap-2">
        {LIMIT_PRESETS.map((l) => (
          <Pill key={l ?? "none"} on={value === l} onClick={() => onChange(l)}>{l === null ? t("cuenta.limitUnlimited") : money(l)}</Pill>
        ))}
      </div>
      {value === null && <p className="m-0 mt-1.5 text-[0.75rem] text-sb-fg-muted">{t("cuenta.limitUnlimitedHint")}</p>}
    </div>
  );
}
