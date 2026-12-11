"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { Button, Ico, Money, useMoney } from "../ui";
import { CELL_TICKET } from "./EnviarForm";
import type { Blocker, Ticket as TicketState } from "../../_utils/ticket";

/**
 * The ticket beside the form: what is about to happen, why it cannot yet, and the one
 * confirm button. It reads "Enviar" with no amount until there is one, becomes "Un momento…"
 * while the request is out, and stays disabled offline.
 */
export function Ticket({ ticket, accounts, blockers, pending, limitLeft, onConfirm }: {
  ticket: TicketState;
  accounts: ReadonlyArray<StarBankAccount>;
  /** What the player's daily limit still allows from the paying account (a Miembro of a shared account); null otherwise. */
  limitLeft?: number | null;
  blockers: readonly Blocker[];
  pending: boolean;
  onConfirm: () => void;
}) {
  const t = useTranslations("starbank");
  const { money } = useMoney();
  const send = ticket.mode === "enviar";
  const from = accounts.find((a) => a.id === ticket.fromId) ?? null;
  const to = accounts.find((a) => a.id === ticket.toId) ?? null;
  const offline = blockers.some((b) => b.key === "offline");
  const first = blockers.find((b) => b.key !== "offline");

  const hint = (b: Blocker): string => {
    switch (b.key) {
      case "recipient": return t("pagos.blocker.recipient");
      case "amount": return send ? t("pagos.blocker.amountSend") : t("pagos.blocker.amountMove");
      case "funds": return t("pagos.blocker.funds", { account: b.params?.account ?? "", balance: money(b.params?.balance ?? 0) });
      case "dailyLimit": return (b.params?.left ?? 0) > 0
        ? t("pagos.blocker.dailyLimit", { account: b.params?.account ?? "", left: money(b.params?.left ?? 0) })
        : t("pagos.blocker.dailyLimitNone", { account: b.params?.account ?? "" });
      case "sameAccounts": return t("pagos.blocker.same");
      case "noSource": return t("pagos.blocker.noSource");
      case "noTarget": return t("pagos.blocker.noTarget");
      default: return "";
    }
  };

  const rows: Array<[string, React.ReactNode]> = [];
  if (send) {
    if (ticket.recipient) rows.push([t("pagos.rowTo"), ticket.recipient.name]);
    if (from) rows.push([t("pagos.rowFrom"), from.name]);
  } else {
    if (from) rows.push([t("pagos.rowFrom"), from.name]);
    if (to) rows.push([t("pagos.rowToAccount"), to.name]);
  }
  rows.push([t("pagos.rowConcept"), ticket.concept.trim() || (send ? t("pagos.defaultConceptSend") : t("pagos.defaultConceptMove"))]);
  if (limitLeft != null) rows.push([t("pagos.rowLimit"), <Money key="limit" value={limitLeft} />]);
  if (from && ticket.amount > 0 && ticket.amount <= from.balance) rows.push([t("pagos.rowAfter"), <Money key="after" value={from.balance - ticket.amount} />]);

  const label = pending
    ? t("pagos.sending")
    : ticket.amount > 0
      ? send ? t("pagos.confirmSend", { amount: money(ticket.amount) }) : t("pagos.confirmMove", { amount: money(ticket.amount) })
      : send ? t("pagos.confirmSendEmpty") : t("pagos.confirmMoveEmpty");

  return (
    <aside aria-live="polite" className={`${CELL_TICKET} flex flex-col gap-4 self-start rounded-sb-lg border border-sb-border bg-sb-surface p-5 shadow-sb-2`}>
      <h2 className="m-0 font-sb-display text-[1rem] font-bold text-sb-fg">{send ? t("pagos.ticketSend") : t("pagos.ticketMove")}</h2>
      <Money value={ticket.amount} className="font-sb-display text-[2.5rem] font-extrabold leading-none tracking-[-0.04em] text-sb-fg" />
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-dashed border-sb-border-strong pt-3.5 text-[0.84375rem]">
        {rows.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-sb-fg-muted">{k}</dt>
            <dd className="m-0 truncate text-right font-semibold text-sb-fg">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      {first && <p className="m-0 text-[0.8125rem] text-sb-fg-muted">{hint(first)}</p>}
      {offline && (
        <div role="status" className="flex items-start gap-2.5 rounded-sb-sm bg-sb-warn-soft p-3 text-[0.8125rem] text-sb-fg">
          <Ico name="wifiOff" size={16} className="mt-0.5 shrink-0 text-sb-warn" />
          <span>{t("pagos.offlineLine")}</span>
        </div>
      )}
      <Button variant="gold" size="lg" className="w-full" loading={pending} disabled={blockers.length > 0 || pending} onClick={onConfirm}>
        {label}
      </Button>
    </aside>
  );
}
