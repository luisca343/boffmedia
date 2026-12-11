"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { AccountAvatar, Button, Ico, Money, Sheet, toast, useMoney } from "../ui";
import { useApiError } from "@/hooks/useApiError";
import { useArchiveAccountMutation } from "../../_hooks/queries";

/**
 * Archive a secondary account. The server sweeps the whole balance to the main account and hides
 * the account in one transaction; the sheet says what will happen to the money and that the name
 * stays reserved, and the button stays disabled while the request is in flight.
 */
export function ArchiveSheet({ uuid, account, onClose, onDone }: {
  uuid: string;
  account: StarBankAccount;
  onClose: () => void;
  onDone?: () => void;
}) {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const { money } = useMoney();
  const archive = useArchiveAccountMutation(uuid);
  const [error, setError] = React.useState("");

  function confirm() {
    if (archive.isPending) return;
    setError("");
    archive.mutate(account.id, {
      onSuccess: () => { toast(t("cuenta.archived", { name: account.name })); onDone?.(); onClose(); },
      onError: (e) => setError(apiError(e, t("cuenta.archiveFailed"))),
    });
  }

  return (
    <Sheet title={t("cuenta.archiveTitle", { name: account.name })} width={440} onClose={onClose}>
      <div className="flex items-center gap-3">
        <span className="inline-flex size-12 overflow-hidden rounded-xl"><AccountAvatar account={account} size={48} square /></span>
        <div className="min-w-0">
          <b className="block truncate text-[1rem] text-sb-fg">{account.name}</b>
          <Money value={account.balance} className="text-[0.84375rem] text-sb-fg-muted" />
        </div>
      </div>
      <div role="note" className="flex items-start gap-2.5 rounded-sb-md border border-sb-border bg-sb-surface-2 p-3.5 text-[0.84375rem] text-sb-fg-2">
        <Ico name="alert" size={16} className="mt-0.5 shrink-0 text-sb-warn" />
        <div className="flex flex-col gap-1.5">
          <b className="text-sb-fg">
            {account.balance > 0 ? t("cuenta.archiveWithBalance", { amount: money(account.balance), name: account.name }) : t("cuenta.archiveEmpty", { name: account.name })}
          </b>
          <span>{t("cuenta.archiveKeep")}</span>
          <span>{t("cuenta.archiveReserved", { name: account.name })}</span>
        </div>
      </div>
      {error && <p role="alert" className="m-0 flex items-center gap-1.5 text-[0.8125rem] font-medium text-sb-neg"><Ico name="alert" size={14} /> {error}</p>}
      <div className="mt-auto flex gap-2 pt-2">
        <Button variant="bad" size="lg" className="flex-1" loading={archive.isPending} onClick={confirm}>
          <Ico name="archive" size={16} /> {archive.isPending ? t("cuenta.archiving") : t("cuenta.archiveConfirm")}
        </Button>
        <Button variant="ghost" size="lg" disabled={archive.isPending} onClick={onClose}>{t("common.cancel")}</Button>
      </div>
    </Sheet>
  );
}
