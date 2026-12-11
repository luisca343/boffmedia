"use client";
import * as React from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { cn } from "@/lib/utils";
import { AccountAvatar, Ico, Money } from "../ui";
import { fmtAgo } from "../../_utils/format";

const BASE = "/smartrotom/starbank";

/**
 * The player's accounts side by side (main first), then a dashed "Nueva cuenta" card. Cards
 * share one height so a row never looks ragged. Each opens that account in Cuentas.
 */
export function AccountCards({ accounts, lastMovementAt }: {
  accounts: ReadonlyArray<StarBankAccount>;
  /** Account id -> ms epoch of its latest movement (accounts without any are left out). */
  lastMovementAt: ReadonlyMap<number, number>;
}) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  return (
    <section aria-label={t("inicio.yourAccounts")} className="flex flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <h2 className="m-0 font-sb-display text-[1.0625rem] font-bold text-sb-fg">{t("inicio.yourAccounts")}</h2>
        <span className="text-[0.8125rem] text-sb-fg-muted">{t("shell.accounts", { count: accounts.length })}</span>
        <span className="flex-1" />
        <Link href={`${BASE}/cuentas`} className="text-[0.8125rem] font-semibold text-sb-acc hover:underline">{t("inicio.manageAccounts")}</Link>
      </div>
      <div className="-mx-1 flex snap-x gap-3.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {accounts.map((a) => {
          const main = a.type === "MAIN";
          const last = lastMovementAt.get(a.id);
          return (
            <Link
              key={a.id}
              href={`${BASE}/cuentas?cuenta=${a.id}`}
              className={cn(
                "flex h-28 min-w-44 max-w-80 flex-1 basis-44 snap-start flex-col justify-between rounded-sb-lg p-3.5 transition-[transform,background-color] hover:-translate-y-0.5",
                main
                  ? "bg-gradient-to-br from-sb-nav-2 to-sb-nav-3 text-white"
                  : "border border-sb-border bg-sb-surface text-sb-fg shadow-sb-1 hover:bg-sb-surface-2",
              )}
            >
              <span className="flex items-center gap-2.5">
                <span className="inline-flex size-[1.875rem] shrink-0 overflow-hidden rounded-[0.4375rem]"><AccountAvatar account={a} size={30} square /></span>
                <b className="min-w-0 flex-1 truncate text-[0.90625rem]">{a.name}</b>
                {main && <span className="rounded-md bg-white/15 px-2 py-0.5 text-[0.6875rem] font-bold text-white">{t("cuenta.main")}</span>}
              </span>
              <span className="min-w-0">
                <Money value={a.balance} className="block whitespace-nowrap font-sb-display text-[1.5625rem] font-extrabold leading-[1.1] tracking-[-0.03em]" />
                <span className={cn("mt-1 block truncate text-[0.78125rem]", main ? "text-white/80" : "text-sb-fg-muted")}>
                  {last ? t("cuenta.lastMovement", { when: fmtAgo(new Date(last), Date.now(), locale) }) : t("cuenta.noMovements")}
                </span>
              </span>
            </Link>
          );
        })}
        <Link
          href={`${BASE}/cuentas?nueva=1`}
          className="flex h-28 min-w-32 flex-[0_0_8rem] snap-start flex-col items-center justify-center gap-2 rounded-sb-lg border-[1.5px] border-dashed border-sb-border-strong text-center text-[0.8125rem] font-semibold text-sb-fg-2 transition-colors hover:bg-sb-surface hover:text-sb-fg"
        >
          <Ico name="plus" size={18} />
          {t("inicio.newAccount")}
        </Link>
      </div>
    </section>
  );
}
