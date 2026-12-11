"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { cn } from "@/lib/utils";
import { Button, Ico, Money, useMoney } from "../ui";
import { movementRef } from "../../_utils/movements";
import type { Ticket } from "../../_utils/ticket";

const SHELL = "flex flex-col gap-4 self-start rounded-sb-lg border border-sb-border bg-sb-surface p-6 shadow-sb-2";

/**
 * What the ticket turns into once the request ended. "Enviado" / "Movido" exist ONLY after the
 * server settled the payment (the reference comes from its transaction id). A failure keeps the
 * ticket's key, so "Reintentar" cannot charge twice. A `replayed` failure means the first attempt
 * of this ticket DID go through before the player edited it: retrying would only be refused
 * again, so it points to Movimientos and a fresh ticket instead.
 */
export function PayResult({ ticket, accounts, canSeeReceipt, onSeeReceipt, onAgain, onDone, onRetry, onCloseUnsent, onSeeMovements }: {
  ticket: Ticket;
  accounts: ReadonlyArray<StarBankAccount>;
  /** The receipt row is already in the loaded history. */
  canSeeReceipt: boolean;
  onSeeReceipt: () => void;
  onAgain: () => void;
  onDone: () => void;
  onRetry: () => void;
  onCloseUnsent: () => void;
  onSeeMovements: () => void;
}) {
  const t = useTranslations("starbank");
  const { money } = useMoney();
  const send = ticket.mode === "enviar";
  const from = accounts.find((a) => a.id === ticket.fromId);
  const to = accounts.find((a) => a.id === ticket.toId);

  if (ticket.status === "failed") {
    const failure = ticket.failure ?? { kind: "server" as const };
    if (failure.kind === "replayed") {
      return (
        <aside role="alert" className={SHELL}>
          <span className="grid size-12 place-items-center rounded-full bg-sb-warn-soft text-sb-warn"><Ico name="alert" size={24} /></span>
          <h2 className="m-0 font-sb-display text-[1.25rem] font-bold text-sb-fg">{t("pagos.errReplayTitle")}</h2>
          <p className="m-0 text-[0.875rem] text-sb-fg-2">{t("pagos.errReplayBody")}</p>
          <Button variant="accent" size="lg" className="w-full" onClick={onSeeMovements}>{t("pagos.seeMovements")}</Button>
          <Button variant="ghost" className="w-full" onClick={onAgain}>{t("pagos.again")}</Button>
        </aside>
      );
    }
    const body =
      failure.kind === "offline" ? t("pagos.errBody")
        : failure.kind === "lost" ? t("pagos.errBodyLost")
          : failure.reason ? t("pagos.errBodyReason", { reason: failure.reason })
            : t("pagos.errBodyServer");
    return (
      <aside role="alert" className={SHELL}>
        <span className="grid size-12 place-items-center rounded-full bg-sb-neg-soft text-sb-neg"><Ico name="alert" size={24} /></span>
        <h2 className="m-0 font-sb-display text-[1.25rem] font-bold text-sb-fg">{failure.kind === "lost" ? t("pagos.errLostTitle") : send ? t("pagos.errSend") : t("pagos.errMove")}</h2>
        <p className="m-0 text-[0.875rem] text-sb-fg-2">{body}</p>
        <Button variant="gold" size="lg" className="w-full" onClick={onRetry}><Ico name="refresh" size={16} /> {t("pagos.retry")}</Button>
        {/* After a lost answer the payment may have gone through, so "sin enviar" would not be true. */}
        <Button variant="ghost" className="w-full" onClick={onCloseUnsent}>{failure.kind === "lost" ? t("common.close") : t("pagos.closeUnsent")}</Button>
      </aside>
    );
  }

  const sub = send
    ? t("pagos.doneSendSub", { name: ticket.recipient?.name ?? "", amount: money(ticket.amount) })
    : t("pagos.doneMoveSub", { amount: money(ticket.amount), from: from?.name ?? "", to: to?.name ?? "" });
  return (
    <aside role="status" className={SHELL}>
      <span className="grid size-12 place-items-center rounded-full bg-sb-pos-soft text-sb-pos"><Ico name="check" size={24} /></span>
      <h2 className="m-0 font-sb-display text-[1.25rem] font-bold text-sb-fg">{send ? t("pagos.doneSend") : t("pagos.doneMove")}</h2>
      <Money value={ticket.amount} className="font-sb-display text-[2.5rem] font-extrabold leading-none tracking-[-0.04em] text-sb-fg" />
      <p className="m-0 text-[0.875rem] text-sb-fg-2">{sub}</p>
      {ticket.transactionId != null && (
        <span className="inline-flex w-fit items-center gap-2 rounded-md bg-sb-surface-3 px-2.5 py-1 text-[0.78125rem] text-sb-fg-2">
          {t("pagos.reference")} <b className="font-sb-mono text-sb-fg">{movementRef(ticket.transactionId)}</b>
        </span>
      )}
      <div className={cn("grid gap-2", canSeeReceipt ? "grid-cols-2" : "grid-cols-1")}>
        {canSeeReceipt && <Button variant="neutral" onClick={onSeeReceipt}>{t("pagos.seeReceipt")}</Button>}
        <Button variant="neutral" onClick={onAgain}>{t("pagos.again")}</Button>
      </div>
      <Button variant="accent" size="lg" className="w-full" onClick={onDone}>{t("common.done")}</Button>
    </aside>
  );
}
