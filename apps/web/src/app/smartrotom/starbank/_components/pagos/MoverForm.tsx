"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { Button, Ico } from "../ui";
import { AccountPicker, AmountAndConcept, CELL_DETAILS, CELL_PEOPLE } from "./EnviarForm";
import type { Ticket, TicketAction } from "../../_utils/ticket";

/** Mover: from one of the player's accounts to another (De / A / Intercambiar), then amount and concept. */
export function MoverForm({ ticket, dispatch, accounts }: {
  ticket: Ticket;
  dispatch: React.Dispatch<TicketAction>;
  accounts: ReadonlyArray<StarBankAccount>;
}) {
  const t = useTranslations("starbank");
  if (accounts.length < 2) {
    return (
      <div className={CELL_PEOPLE}>
        <p role="status" className="m-0 rounded-sb-md border border-sb-border bg-sb-surface-2 p-4 text-[0.875rem] text-sb-fg-2">{t("pagos.needTwo")}</p>
      </div>
    );
  }
  return (
    <>
      <div className={`${CELL_PEOPLE} flex flex-col gap-3`}>
        <AccountPicker label={t("pagos.moveFrom")} ariaLabel={t("pagos.moveSourceAria")} accounts={accounts} value={ticket.fromId} onChange={(id) => dispatch({ type: "from", id })} />
        <div>
          <Button size="sm" variant="neutral" onClick={() => dispatch({ type: "swap" })}><Ico name="arrows" size={14} /> {t("pagos.swap")}</Button>
        </div>
        <AccountPicker label={t("pagos.moveTo")} ariaLabel={t("pagos.moveTargetAria")} accounts={accounts} value={ticket.toId} disabledId={ticket.fromId} onChange={(id) => dispatch({ type: "to", id })} />
      </div>
      <div className={CELL_DETAILS}>
        <AmountAndConcept ticket={ticket} dispatch={dispatch} />
      </div>
    </>
  );
}
