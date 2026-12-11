"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { AccountAvatar, Button, Card, Ico, Money, Sparkline, toast } from "../ui";
import { TxRow } from "../TxRow";
import { fmtDate } from "../../_utils/format";
import type { Movement } from "../../_types";

const BASE = "/smartrotom/starbank";

/**
 * One account: balance, a 30-day sparkline, what the account is for, and its last
 * movements. The main account shows the name others pay it by; a secondary one offers
 * moving money in and out of it, editing it and archiving it. Nothing here shares it.
 */
export function AccountDetail({ account, series, rows, onOpen, onEdit, onArchive }: {
  account: StarBankAccount;
  /** Balance at the end of each of the last days, oldest first. */
  series: readonly number[];
  /** Latest movements of this account, newest first. */
  rows: readonly Movement[];
  onOpen: (m: Movement) => void;
  onEdit: () => void;
  onArchive: () => void;
}) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const main = account.type === "MAIN";

  async function copyHandle() {
    try {
      await navigator.clipboard.writeText(account.name);
      toast(t("cuenta.handleCopied"));
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card aria-label={t("cuenta.chosen")} className="gap-4 p-5">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex size-14 overflow-hidden rounded-xl"><AccountAvatar account={account} size={56} square /></span>
          <div className="min-w-0">
            <h2 className="m-0 truncate font-sb-display text-[1.25rem] font-bold text-sb-fg">{account.name}</h2>
            <span className="text-[0.8125rem] text-sb-fg-muted">{main ? t("cuenta.main") : t("cuenta.secondary")}</span>
          </div>
        </div>
        <Money value={account.balance} className="font-sb-display text-[2.5rem] font-extrabold leading-none tracking-[-0.04em] text-sb-fg" />
        {series.length > 1 && <div aria-hidden="true"><Sparkline data={[...series]} height={56} color="rgb(var(--sb-cob))" fillFrom="rgba(0,150,217,0.2)" fillTo="rgba(0,150,217,0)" /></div>}
        <p className="m-0 text-[0.84375rem] text-sb-fg-2">{main ? t("cuenta.noteMain") : t("cuenta.noteSecondary")}</p>
        {main && (
          <div>
            <span className="mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{t("cuenta.handle")}</span>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-sb-border bg-sb-surface-2 px-3 py-2">
              <span className="truncate font-sb-mono text-[0.875rem] font-semibold text-sb-fg">{account.name}</span>
              <Button size="sm" variant="ghost" onClick={copyHandle}><Ico name="copy" size={14} /> {t("common.copy")}</Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {main ? (
            <Button variant="neutral" href={`${BASE}/enviar`}><Ico name="send" size={16} /> {t("cuenta.send")}</Button>
          ) : (
            <>
              <Button variant="neutral" href={`${BASE}/enviar?modo=mover&a=${account.id}`}><Ico name="plus" size={16} /> {t("cuenta.addMoney")}</Button>
              <Button variant="neutral" href={`${BASE}/enviar?modo=mover&de=${account.id}`}><Ico name="arrows" size={16} /> {t("cuenta.takeMoney")}</Button>
              <Button variant="ghost" onClick={onEdit}><Ico name="pencil" size={16} /> {t("cuenta.edit")}</Button>
              <Button variant="ghost" onClick={onArchive}><Ico name="archive" size={16} /> {t("cuenta.archive")}</Button>
            </>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
          <h2 className="m-0 font-sb-display text-[1rem] font-bold text-sb-fg">{t("cuenta.lastMovements")}</h2>
          <Button size="sm" variant="ghost" href={`${BASE}/transacciones?cuenta=${account.id}&p=all`}>{t("cuenta.seeAll")}</Button>
        </div>
        {rows.length > 0 ? (
          rows.map((m) => <TxRow key={m.id} movement={m} variant="compact" trailing={fmtDate(m.date, "short", locale)} onClick={onOpen} />)
        ) : (
          <p className="m-0 border-t border-sb-border px-5 py-5 text-[0.84375rem] text-sb-fg-muted">{t("cuenta.emptyMovements")}</p>
        )}
      </Card>
    </div>
  );
}
