"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { Button, Card, Chip, Ico, Money, useMoney, toast } from "../ui";
import { useApiError } from "@/hooks/useApiError";
import { useMyInvites, usePayFine, useRequests, type PendingFine } from "../../_hooks/queries";
import { incomingPending, outgoingGroups } from "../../_utils/requests";
import { RequestItems } from "./RequestItems";
import { InviteItems } from "./InviteItems";
import { pendingInvites } from "../../_utils/shared";
import { useConnection } from "../../_hooks/useConnection";

/**
 * Things that wait for the player: fines and payment requests (what others ask of them, and
 * what they asked). Paying asks first ("Se descontarán … de …"), the button is disabled while
 * the request is in flight, and an offline or underfunded payment says why instead of failing
 * quietly.
 */
export function Bandeja({ uuid, fines, main }: { uuid: string | null | undefined; fines: readonly PendingFine[]; main: StarBankAccount | null }) {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const { money } = useMoney();
  const { offline } = useConnection();
  const pay = usePayFine(uuid);
  const requests = useRequests(uuid);
  const incoming = React.useMemo(() => incomingPending(requests.data ?? []), [requests.data]);
  const outgoing = React.useMemo(() => outgoingGroups(requests.data ?? []), [requests.data]);
  const invitesQuery = useMyInvites(uuid);
  const invites = React.useMemo(() => pendingInvites(invitesQuery.data ?? []), [invitesQuery.data]);
  const total = fines.length + incoming.length + outgoing.length + invites.length;
  const [confirming, setConfirming] = React.useState<number | null>(null);

  function confirm(fine: PendingFine) {
    if (offline) { toast.error(t("bandeja.offline")); return; }
    if (main && fine.amount > main.balance) { toast.error(t("bandeja.noFunds", { account: main.name })); return; }
    pay.mutate(
      { id: fine.id, code: fine.code },
      {
        onSuccess: () => { setConfirming(null); toast(t("bandeja.paid", { code: fine.code })); },
        onError: (e) => toast.error(apiError(e, t("bandeja.failed"))),
      },
    );
  }

  return (
    <section id="sb-bandeja" aria-label={t("bandeja.title")} className="flex min-w-0 scroll-mt-4 flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <h2 className="m-0 font-sb-display text-[1.0625rem] font-bold text-sb-fg">{t("bandeja.title")}</h2>
        <span className="text-[0.8125rem] text-sb-fg-muted">{t("bandeja.count", { count: total })}</span>
      </div>
      {invitesQuery.isError && (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2 text-[0.8125rem] text-sb-fg-muted">
          {t("bandeja.invitesFailed")}
          <Button size="sm" variant="ghost" loading={invitesQuery.isFetching} onClick={() => void invitesQuery.refetch()}>{t("common.retry")}</Button>
        </p>
      )}
      {requests.isError && (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2 text-[0.8125rem] text-sb-fg-muted">
          {t("bandeja.requestsFailed")}
          <Button size="sm" variant="ghost" loading={requests.isFetching} onClick={() => void requests.refetch()}>{t("common.retry")}</Button>
        </p>
      )}
      {total === 0 ? (
        <Card>
          <div className="flex flex-col items-center gap-2 px-6 py-8 text-center">
            <Ico name="check" size={22} className="text-sb-pos" />
            <b className="text-[0.9375rem] text-sb-fg">{t("bandeja.emptyTitle")}</b>
            <p className="m-0 text-[0.8125rem] text-sb-fg-muted">{t("bandeja.emptyBody")}</p>
          </div>
        </Card>
      ) : (
        <>
        <InviteItems uuid={uuid} invites={invites} />
        <RequestItems uuid={uuid} main={main} incoming={incoming} outgoing={outgoing} />
        {fines.map((f) => {
          const asking = confirming === f.id;
          const paying = pay.isPending && pay.variables?.id === f.id;
          return (
            <Card key={f.id} className="gap-3 p-4">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sb-warn-soft text-sb-warn"><Ico name="receipt" size={18} /></span>
                <div className="min-w-0 flex-1">
                  <b className="block text-[0.90625rem] text-sb-fg">{t("bandeja.fineTitle", { code: f.code })}</b>
                  <span className="block text-[0.78125rem] text-sb-fg-muted">{f.reason}</span>
                </div>
                <Money value={f.amount} className="text-[0.9375rem] font-extrabold text-sb-fg" />
              </div>
              {!asking ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="go" disabled={pay.isPending} onClick={() => setConfirming(f.id)}>{t("bandeja.payFine")}</Button>
                  <Chip variant="warn">{t("bandeja.fineFrom")}</Chip>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 rounded-sb-sm bg-sb-surface-2 p-3">
                  <span className="text-[0.8125rem] text-sb-fg-2">{t("bandeja.confirm", { amount: money(f.amount), account: main?.name ?? "" })}</span>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="gold" loading={paying} disabled={pay.isPending} onClick={() => confirm(f)}>{paying ? t("bandeja.paying") : t("bandeja.confirmPay", { amount: money(f.amount) })}</Button>
                    <Button size="sm" variant="ghost" disabled={pay.isPending} onClick={() => setConfirming(null)}>{t("bandeja.notNow")}</Button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
        </>
      )}
    </section>
  );
}
