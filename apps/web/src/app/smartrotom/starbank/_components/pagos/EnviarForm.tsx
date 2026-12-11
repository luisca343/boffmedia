"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { cn } from "@/lib/utils";
import { AccountAvatar, Input, Money } from "../ui";
import { RecipientPicker } from "./RecipientPicker";
import { fmtGrouped, parseAmount } from "../../_utils/format";
import { CONCEPT_MAX, type Ticket, type TicketAction } from "../../_utils/ticket";
import type { Recent } from "../../_utils/movements";

/**
 * Grid cells of the Pagos composer. Under 1100 px everything stacks; from 1100 the ticket sits
 * to the right of the form; from 1600 it is three columns (people | amount, account, concept
 * | ticket) so the whole composer fits 1920 x 1032 without scrolling.
 */
export const CELL_PEOPLE = "min-w-0 min-[1100px]:col-start-1 min-[1100px]:row-start-1 min-[1600px]:col-start-1";
export const CELL_DETAILS = "min-w-0 flex flex-col gap-4 min-[1100px]:col-start-1 min-[1100px]:row-start-2 min-[1600px]:col-start-2 min-[1600px]:row-start-1";
export const CELL_TICKET = "min-w-0 min-[1100px]:col-start-2 min-[1100px]:row-span-2 min-[1100px]:row-start-1 min-[1600px]:col-start-3 min-[1600px]:row-span-1";

const QUICK = [100, 500, 1000, 5000];

export function FieldLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{children}</label>;
}

/** A row of the player's accounts to choose from (name + balance). */
export function AccountPicker({ label, accounts, value, onChange, disabledId, ariaLabel }: {
  label: string;
  accounts: ReadonlyArray<StarBankAccount>;
  value: number | null;
  onChange: (id: number) => void;
  /** An account that cannot be chosen here (the other side of a move). */
  disabledId?: number | null;
  ariaLabel?: string;
}) {
  return (
    <div>
      <span className="mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{label}</span>
      <div role="group" aria-label={ariaLabel ?? label} className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-2">
        {accounts.map((a) => {
          const on = a.id === value;
          return (
            <button
              key={a.id}
              type="button"
              aria-pressed={on}
              disabled={a.id === disabledId}
              onClick={() => onChange(a.id)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition-colors disabled:opacity-40",
                on ? "border-sb-cob bg-sb-acc-soft" : "border-sb-border-strong bg-sb-surface hover:bg-sb-surface-2",
              )}
            >
              <span className="inline-flex size-8 shrink-0 overflow-hidden rounded-lg"><AccountAvatar account={a} size={32} square /></span>
              <span className="min-w-0">
                <b className="block truncate text-[0.8125rem] text-sb-fg">{a.name}</b>
                <Money value={a.balance} className="block text-[0.75rem] text-sb-fg-muted" />
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Amount (whole ₽, quick pills) and the optional concept: the same two fields for Enviar and Mover. */
export function AmountAndConcept({ ticket, dispatch, children, amountLabel }: { ticket: Ticket; dispatch: React.Dispatch<TicketAction>; children?: React.ReactNode; amountLabel?: string }) {
  const t = useTranslations("starbank");
  const [text, setText] = React.useState(ticket.amount > 0 ? String(ticket.amount) : "");
  // A new ticket ("Otra operación") or an outside change starts the box over.
  React.useEffect(() => {
    setText((prev) => (parseAmount(prev) === ticket.amount ? prev : ticket.amount > 0 ? String(ticket.amount) : ""));
  }, [ticket.amount, ticket.key]);
  return (
    <>
      <div>
        <FieldLabel htmlFor="sb-amt">{amountLabel ?? t("pagos.amountLabel")}</FieldLabel>
        <div className="flex h-14 items-center gap-2 rounded-lg border border-sb-border-strong bg-sb-surface-2 px-3.5 focus-within:border-sb-acc focus-within:shadow-[0_0_0_3px_var(--sb-acc-soft)]">
          <input
            id="sb-amt"
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            value={text}
            onChange={(e) => {
              const digits = e.target.value.replace(/\D/g, "").slice(0, 9);
              setText(digits);
              dispatch({ type: "amount", amount: digits ? Number(digits) : 0 });
            }}
            className="min-w-0 flex-1 bg-transparent font-sb-display text-[1.75rem] font-extrabold tabular-nums text-sb-fg outline-none placeholder:text-sb-fg-subtle"
          />
          <span aria-hidden="true" className="text-[1.25rem] font-bold text-sb-fg-muted">₽</span>
        </div>
        <div role="group" aria-label={t("pagos.quick")} className="mt-2 flex flex-wrap gap-2">
          {QUICK.map((q) => (
            <button key={q} type="button" onClick={() => { setText(String(q)); dispatch({ type: "amount", amount: q }); }}
              className="inline-flex h-8 items-center rounded-full border border-sb-border-strong bg-sb-surface px-3 text-[0.78125rem] font-semibold tabular-nums text-sb-fg-2 transition-colors hover:bg-sb-surface-2">
              {fmtGrouped(q)} ₽
            </button>
          ))}
        </div>
      </div>

      {children}

      <div>
        <FieldLabel htmlFor="sb-con">{t("pagos.concept")}</FieldLabel>
        <Input id="sb-con" maxLength={CONCEPT_MAX} placeholder={t("pagos.conceptPlaceholder")} value={ticket.concept} onChange={(e) => dispatch({ type: "concept", concept: e.target.value })} />
        <p className="m-0 mt-1 text-[0.71875rem] text-sb-fg-muted">{t("pagos.conceptCount", { count: ticket.concept.length })}</p>
      </div>
    </>
  );
}

/** Enviar: who, how much, from which account, and why. */
export function EnviarForm({ ticket, dispatch, accounts, recents }: {
  ticket: Ticket;
  dispatch: React.Dispatch<TicketAction>;
  accounts: ReadonlyArray<StarBankAccount>;
  recents: readonly Recent[];
}) {
  const t = useTranslations("starbank");
  return (
    <>
      <div className={CELL_PEOPLE}>
        <RecipientPicker
          value={ticket.recipient}
          recents={recents}
          onPick={(r) => dispatch({ type: "recipient", recipient: r })}
          onClear={() => dispatch({ type: "recipient", recipient: null })}
        />
      </div>
      <div className={CELL_DETAILS}>
        <AmountAndConcept ticket={ticket} dispatch={dispatch}>
          <AccountPicker label={t("pagos.payFrom")} accounts={accounts} value={ticket.fromId} onChange={(id) => dispatch({ type: "from", id })} />
        </AmountAndConcept>
      </div>
    </>
  );
}
