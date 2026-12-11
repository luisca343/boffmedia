"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { useApiError } from "@/hooks/useApiError";
import { Button, Ico, Sheet, toast } from "../ui";
import { RecipientPicker } from "../pagos/RecipientPicker";
import { LimitPills } from "./LimitPills";
import { useAccountMembers, useInviteMutation } from "../../_hooks/queries";
import { alreadyIn, DEFAULT_DAILY_LIMIT } from "../../_utils/shared";
import type { TicketRecipient } from "../../_utils/ticket";

/**
 * Titular: invite one more player to an existing account. The player is found by the same
 * search Enviar uses (the server wants their main account id); they start as a Miembro with
 * the chosen daily limit once they accept from their Bandeja.
 */
export function InviteSheet({ uuid, account, selfAccountId, onClose }: {
  uuid: string;
  account: StarBankAccount;
  selfAccountId: number | null;
  onClose: () => void;
}) {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const members = useAccountMembers(account.id);
  const invite = useInviteMutation(uuid);
  const [picked, setPicked] = React.useState<TicketRecipient | null>(null);
  const [limit, setLimit] = React.useState<number | null>(DEFAULT_DAILY_LIMIT);
  const [error, setError] = React.useState("");

  const taken = React.useMemo(() => alreadyIn(members.data?.members ?? [], members.data?.invites ?? []), [members.data]);
  const problem = picked
    ? picked.accountId === selfAccountId
      ? t("cuenta.inviteSelf")
      : taken.has(picked.name.toLowerCase())
        ? t("cuenta.inviteTaken", { name: picked.name })
        : ""
    : "";

  function send() {
    if (!picked || problem || invite.isPending) return;
    setError("");
    invite.mutate(
      { accountId: account.id, inviteeAccountId: picked.accountId, dailyLimit: limit },
      {
        onSuccess: () => { toast(t("cuenta.inviteSent", { name: picked.name })); onClose(); },
        onError: (e) => setError(apiError(e, t("cuenta.inviteFailed"))),
      },
    );
  }

  return (
    <Sheet title={t("cuenta.inviteTitle", { name: account.name })} width={440} onClose={onClose}>
      <p className="m-0 text-[0.84375rem] text-sb-fg-2">{t("cuenta.inviteIntro")}</p>
      <fieldset disabled={invite.isPending} className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0">
        <RecipientPicker label={t("cuenta.inviteTo")} value={picked} recents={[]} onPick={setPicked} onClear={() => { setPicked(null); setError(""); }} disabled={invite.isPending} />
        <div>
          <span className="mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{t("cuenta.limitLabel")}</span>
          <LimitPills value={limit} onChange={setLimit} ariaLabel={t("cuenta.limitGroup")} />
        </div>
      </fieldset>
      {(problem || error) && <p role="alert" className="m-0 flex items-center gap-1.5 text-[0.8125rem] font-medium text-sb-neg"><Ico name="alert" size={14} /> {problem || error}</p>}
      <div className="mt-auto flex gap-2 pt-2">
        <Button variant="gold" size="lg" className="flex-1" loading={invite.isPending} disabled={!picked || Boolean(problem) || invite.isPending} onClick={send}>
          {invite.isPending ? t("cuenta.inviteSending") : t("cuenta.inviteSend")}
        </Button>
        <Button variant="ghost" size="lg" disabled={invite.isPending} onClick={onClose}>{t("common.cancel")}</Button>
      </div>
    </Sheet>
  );
}
