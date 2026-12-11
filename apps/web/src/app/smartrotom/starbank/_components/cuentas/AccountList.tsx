"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { cn } from "@/lib/utils";
import { AccountAvatar, Card, Ico, Money } from "../ui";
import { fmtAgo } from "../../_utils/format";

/**
 * The player's accounts, main first, with the balance and when each last moved. House
 * accounts never appear here: the API only returns the player's own. The selected one is
 * kept in the URL by the page.
 */
export function AccountList({ accounts, selectedId, lastMovementAt, onSelect, onNew }: {
  accounts: ReadonlyArray<StarBankAccount>;
  selectedId: number | null;
  lastMovementAt: ReadonlyMap<number, number>;
  onSelect: (id: number) => void;
  onNew: () => void;
}) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  return (
    <Card>
      {accounts.map((a) => {
        const last = lastMovementAt.get(a.id);
        const on = a.id === selectedId;
        return (
          <button
            key={a.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(a.id)}
            className={cn("relative grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3.5 border-b border-sb-border px-4 py-3.5 text-left transition-colors hover:bg-sb-surface-2", on && "bg-sb-acc-soft hover:bg-sb-acc-soft")}
          >
            {on && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-sb-cob" />}
            <span className="inline-flex size-11 overflow-hidden rounded-[0.6875rem]"><AccountAvatar account={a} size={44} square /></span>
            <span className="min-w-0">
              <b className="block truncate text-[0.9375rem] text-sb-fg">{a.name}</b>
              <span className="block truncate text-[0.78125rem] text-sb-fg-muted">
                {a.type === "MAIN" ? t("cuenta.main") : t("cuenta.secondary")} · {last ? t("cuenta.lastMovement", { when: fmtAgo(new Date(last), Date.now(), locale) }) : t("cuenta.noMovements")}
              </span>
            </span>
            <Money value={a.balance} className="text-[1rem] font-extrabold text-sb-fg" />
          </button>
        );
      })}
      <button type="button" onClick={onNew} className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-sb-surface-2">
        <span className="grid size-11 place-items-center rounded-[0.6875rem] border-[1.5px] border-dashed border-sb-border-strong text-sb-fg-2"><Ico name="plus" size={18} /></span>
        <span className="min-w-0">
          <b className="block text-[0.9375rem] text-sb-fg">{t("cuenta.addTitle")}</b>
          <span className="block text-[0.78125rem] text-sb-fg-muted">{t("cuenta.addSub")}</span>
        </span>
      </button>
    </Card>
  );
}
