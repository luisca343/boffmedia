"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { useApiError } from "@/hooks/useApiError";
import { Button, Card, Chip, ContactAvatar, Ico, useMoney, toast } from "../ui";
import { useInviteAnswerMutation } from "../../_hooks/queries";
import { useConnection } from "../../_hooks/useConnection";
import { fmtAgo } from "../../_utils/format";
import type { SBInvite } from "../../_types";

/**
 * Bandeja items for invitations to a shared account: who invites you, what you will be able to
 * do (the daily limit they set) and Aceptar / Rechazar. Both buttons are disabled while an
 * answer is in flight, so one press is one POST; the list refreshes either way.
 */
export function InviteItems({ uuid, invites }: { uuid: string | null | undefined; invites: readonly SBInvite[] }) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const apiError = useApiError();
  const { money } = useMoney();
  const { offline } = useConnection();
  const answer = useInviteAnswerMutation(uuid);

  function reply(i: SBInvite, action: "accept" | "decline") {
    if (answer.isPending) return;
    if (offline) { toast.error(t("bandeja.offlineAction")); return; }
    answer.mutate(
      { id: i.id, action },
      {
        onSuccess: () => toast(action === "accept" ? t("bandeja.inviteAccepted", { account: i.accountName }) : t("bandeja.inviteDeclined", { account: i.accountName })),
        onError: (e) => toast.error(apiError(e, t("bandeja.inviteFailed"))),
      },
    );
  }

  return (
    <>
      {invites.map((i) => {
        const mine = answer.isPending && answer.variables?.id === i.id;
        return (
          <Card key={`invite-${i.id}`} className="gap-3 p-4">
            <div className="flex items-start gap-3">
              <ContactAvatar name={i.inviterName} type="MAIN" size={36} />
              <div className="min-w-0 flex-1">
                <b className="block text-[0.90625rem] text-sb-fg">{t("bandeja.inviteTitle", { name: i.inviterName, account: i.accountName })}</b>
                <span className="block text-[0.78125rem] text-sb-fg-muted">
                  {i.dailyLimit === null ? t("bandeja.inviteSubUnlimited") : t("bandeja.inviteSub", { limit: money(i.dailyLimit) })} · {fmtAgo(new Date(i.createdAt), Date.now(), locale)}
                </span>
              </div>
              <Chip variant="info"><Ico name="users" size={12} /> {t("cuenta.shared")}</Chip>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="go" disabled={answer.isPending} loading={mine && answer.variables?.action === "accept"} onClick={() => reply(i, "accept")}>{t("bandeja.accept")}</Button>
              <Button size="sm" variant="neutral" disabled={answer.isPending} loading={mine && answer.variables?.action === "decline"} onClick={() => reply(i, "decline")}>{t("bandeja.decline")}</Button>
            </div>
          </Card>
        );
      })}
    </>
  );
}
