"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { StarBankAccount, StarBankPaymentRequest } from "@boffmedia/shared";
import { useApiError } from "@/hooks/useApiError";
import { Button, Card, Chip, ContactAvatar, Ico, Money, useMoney, toast } from "../ui";
import { usePayRequestMutation, useRequestActionMutation, type RequestAction } from "../../_hooks/queries";
import { useConnection } from "../../_hooks/useConnection";
import { fmtAgo } from "../../_utils/format";
import type { OutgoingGroup } from "../../_utils/requests";
import { useNames } from "../pagos/RequestTicket";

/**
 * Bandeja items that come from payment requests: what others ask of the player (Pagar /
 * Rechazar) and what the player asked (Esperando su pago, Recordar, Cancelar; a divided
 * expense lists each person with Pagó / Pendiente). There is no undo anywhere: the server has
 * none, so nothing here pretends to. Every button is disabled while any request action is out,
 * so one press is one POST.
 */
export function RequestItems({ uuid, main, incoming, outgoing }: {
  uuid: string | null | undefined;
  main: StarBankAccount | null;
  incoming: readonly StarBankPaymentRequest[];
  outgoing: readonly OutgoingGroup[];
}) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const apiError = useApiError();
  const names = useNames();
  const { money } = useMoney();
  const { offline } = useConnection();
  const pay = usePayRequestMutation(uuid);
  const act = useRequestActionMutation(uuid);
  const [working, setWorking] = React.useState<string | null>(null);
  const [confirming, setConfirming] = React.useState<StarBankPaymentRequest["id"] | null>(null);
  const busy = working != null;
  const ago = (iso: string) => fmtAgo(new Date(iso), Date.now(), locale);

  async function run(key: string, task: () => Promise<void>) {
    if (working != null) return;
    setWorking(key);
    try {
      await task();
    } catch (e) {
      toast.error(apiError(e, t("bandeja.reqFailed")));
    } finally {
      setWorking(null);
    }
  }

  function payIt(r: StarBankPaymentRequest) {
    if (offline) { toast.error(t("bandeja.offline")); return; }
    if (main && r.amount > main.balance) { toast.error(t("bandeja.noFunds", { account: main.name })); return; }
    void run(`pay:${r.id}`, async () => {
      await pay.mutateAsync({ id: r.id, fromAccountId: main?.id });
      setConfirming(null);
      toast(t("bandeja.reqPaid", { name: r.requesterName }));
    });
  }

  function simple(r: StarBankPaymentRequest, action: RequestAction, doneText: string) {
    if (offline) { toast.error(t("bandeja.offlineAction")); return; }
    void run(`${action}:${r.id}`, async () => {
      await act.mutateAsync({ id: r.id, action });
      toast(doneText);
    });
  }

  function many(g: OutgoingGroup, action: "remind" | "cancel") {
    if (offline) { toast.error(t("bandeja.offlineAction")); return; }
    const rows = action === "remind" ? g.pending.filter((r) => r.canRemind) : g.pending;
    if (rows.length === 0) return;
    void run(`${action}:${g.groupId}`, async () => {
      for (const r of rows) await act.mutateAsync({ id: r.id, action });
      toast(action === "remind" ? t("bandeja.reminded", { names: names(rows.map((r) => r.payerName)) }) : t("bandeja.cancelledRest"));
    });
  }

  return (
    <>
      {incoming.map((r) => {
        const asking = confirming === r.id;
        const paying = working === `pay:${r.id}`;
        return (
          <Card key={`in-${r.id}`} className="gap-3 p-4">
            <div className="flex items-start gap-3">
              <ContactAvatar name={r.requesterName} type="MAIN" size={36} />
              <div className="min-w-0 flex-1">
                <b className="block text-[0.90625rem] text-sb-fg">{t("bandeja.reqInTitle", { name: r.requesterName })}</b>
                <span className="block truncate text-[0.78125rem] text-sb-fg-muted">{r.concept} · {ago(r.createdAt)}</span>
              </div>
              <Money value={r.amount} className="text-[0.9375rem] font-extrabold text-sb-fg" />
            </div>
            {!asking ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="go" disabled={busy} onClick={() => setConfirming(r.id)}>{t("bandeja.pay")}</Button>
                <Button size="sm" variant="neutral" disabled={busy} loading={working === `decline:${r.id}`}
                  onClick={() => simple(r, "decline", t("bandeja.declined", { name: r.requesterName }))}>{t("bandeja.decline")}</Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 rounded-sb-sm bg-sb-surface-2 p-3">
                <span className="text-[0.8125rem] text-sb-fg-2">{t("bandeja.confirm", { amount: money(r.amount), account: main?.name ?? "" })}</span>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="gold" loading={paying} disabled={busy} onClick={() => payIt(r)}>{paying ? t("bandeja.paying") : t("bandeja.confirmPay", { amount: money(r.amount) })}</Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>{t("bandeja.notNow")}</Button>
                </div>
              </div>
            )}
          </Card>
        );
      })}

      {outgoing.map((g) => {
        const first = g.requests[0];
        const owed = g.pending.reduce((s, r) => s + r.amount, 0);
        const canRemind = g.pending.some((r) => r.canRemind);
        if (!g.split) {
          const r = g.pending[0];
          return (
            <Card key={`out-${g.groupId}`} className="gap-3 p-4">
              <div className="flex items-start gap-3">
                <ContactAvatar name={r.payerName} type="MAIN" size={36} />
                <div className="min-w-0 flex-1">
                  <b className="block text-[0.90625rem] text-sb-fg">{t("bandeja.reqOutTitle", { name: r.payerName })}</b>
                  <span className="block truncate text-[0.78125rem] text-sb-fg-muted">{r.concept} · {ago(r.createdAt)}</span>
                </div>
                <Money value={r.amount} className="text-[0.9375rem] font-extrabold text-sb-fg" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Chip>{t("bandeja.waiting")}</Chip>
                <Button size="sm" variant="ghost" disabled={busy || !r.canRemind} loading={working === `remind:${r.id}`}
                  onClick={() => simple(r, "remind", t("bandeja.reminded", { names: r.payerName }))}>{t("bandeja.remind")}</Button>
                <Button size="sm" variant="ghost" disabled={busy} loading={working === `cancel:${r.id}`}
                  onClick={() => simple(r, "cancel", t("bandeja.cancelled", { name: r.payerName }))}>{t("bandeja.cancel")}</Button>
              </div>
              {!r.canRemind && <p className="m-0 text-[0.75rem] text-sb-fg-muted">{t("bandeja.remindWait")}</p>}
            </Card>
          );
        }
        const paid = g.requests.filter((r) => r.status === "paid").length;
        return (
          <Card key={`out-${g.groupId}`} className="gap-3 p-4">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sb-acc-soft text-sb-acc"><Ico name="users" size={18} /></span>
              <div className="min-w-0 flex-1">
                <b className="block text-[0.90625rem] text-sb-fg">{t("bandeja.splitTitle", { concept: first.concept })}</b>
                <span className="block text-[0.78125rem] text-sb-fg-muted">{t("bandeja.splitSub", { paid, total: g.requests.length, owed: money(owed) })} · {ago(g.createdAt)}</span>
              </div>
            </div>
            <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
              {g.requests.map((r) => (
                <li key={r.id} className="flex items-center gap-2.5 text-[0.84375rem]">
                  <ContactAvatar name={r.payerName} type="MAIN" size={24} />
                  <span className="min-w-0 flex-1 truncate font-semibold text-sb-fg">{r.payerName}</span>
                  <Money value={r.amount} className="font-bold tabular-nums text-sb-fg" />
                  <Chip variant={r.status === "paid" ? "ok" : r.status === "declined" ? "bad" : "neutral"}>{t(`bandeja.state.${r.status}`)}</Chip>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="neutral" disabled={busy || !canRemind} loading={working === `remind:${g.groupId}`} onClick={() => many(g, "remind")}>{t("bandeja.remindMissing")}</Button>
              <Button size="sm" variant="ghost" disabled={busy} loading={working === `cancel:${g.groupId}`} onClick={() => many(g, "cancel")}>{t("bandeja.cancelPending")}</Button>
            </div>
            {!canRemind && <p className="m-0 text-[0.75rem] text-sb-fg-muted">{t("bandeja.remindWait")}</p>}
          </Card>
        );
      })}
    </>
  );
}
