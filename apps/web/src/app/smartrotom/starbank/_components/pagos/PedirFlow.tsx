"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount, StarBankPaymentRequestGroup } from "@boffmedia/shared";
import { cn } from "@/lib/utils";
import { useApiError } from "@/hooks/useApiError";
import { ContactAvatar, Ico, Money, Seg, toast, useMoney } from "../ui";
import { AccountPicker, AmountAndConcept, CELL_DETAILS, CELL_PEOPLE } from "./EnviarForm";
import { RecipientPicker } from "./RecipientPicker";
import { RequestResult, RequestTicket } from "./RequestTicket";
import { useCreateRequestsMutation } from "../../_hooks/queries";
import { MAX_PAYERS, requestBlockers, splitShares } from "../../_utils/requests";
import { newTicket, ticketReducer, type Ticket, type TicketAction, type TicketRecipient } from "../../_utils/ticket";
import type { Recent } from "../../_utils/movements";

const reduce = (s: Ticket, a: TicketAction): Ticket => ticketReducer(s, a);

interface Done { split: boolean; names: string[]; amount: number; each: number }

/**
 * Pedir (one payer) and Dividir un gasto (several): the same form with a different heading.
 * It renders the three cells of the Pagos grid. Creating a request moves no money: it lands
 * in the payers' Bandeja, and the button stays disabled while the POST is out.
 */
export function PedirFlow({ uuid, accounts, mainId, initialReceiveId = null, offline, recents, split, onSplitChange, initialAmount, initialConcept, onBandeja, onDone }: {
  uuid: string | null | undefined;
  /** Only accounts a request can land on (the player is their Titular). */
  accounts: ReadonlyArray<StarBankAccount>;
  mainId: number | null;
  /** «Pedir» from an account's detail lands on that account, when it is one of `accounts`. */
  initialReceiveId?: number | null;
  offline: boolean;
  recents: readonly Recent[];
  split: boolean;
  onSplitChange: (split: boolean) => void;
  initialAmount: number;
  initialConcept: string;
  onBandeja: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const { money } = useMoney();
  const create = useCreateRequestsMutation(uuid);
  const [ticket, dispatch] = React.useReducer(reduce, undefined, () => newTicket({
    fromId: initialReceiveId != null && accounts.some((a) => a.id === initialReceiveId) ? initialReceiveId : mainId,
    amount: initialAmount,
    concept: initialConcept,
  }));
  const [people, setPeople] = React.useState<TicketRecipient[]>([]);
  const [includeMe, setIncludeMe] = React.useState(false);
  const [done, setDone] = React.useState<Done | null>(null);

  const receive = accounts.find((a) => a.id === ticket.fromId) ?? null;
  const shares = splitShares(ticket.amount, people.length, split && includeMe);
  const blockers = requestBlockers({ split, payers: people.length, amount: ticket.amount, includeMe, hasAccount: receive != null, offline });
  const pending = create.isPending;
  const own = React.useMemo(() => new Set(accounts.map((a) => a.id)), [accounts]);

  function pick(r: TicketRecipient) {
    if (own.has(r.accountId)) return;
    setPeople((prev) => {
      if (!split) return [r];
      if (prev.some((p) => p.accountId === r.accountId) || prev.length >= MAX_PAYERS) return prev;
      return [...prev, r];
    });
  }
  function changeSplit(next: boolean) {
    if (next === split) return;
    setPeople((prev) => (next ? prev : prev.slice(0, 1)));
    onSplitChange(next);
  }

  function submit() {
    if (blockers.length > 0 || create.isPending) return;
    const concept = ticket.concept.trim() || (split ? t("pedir.defaultConceptSplit") : t("pedir.defaultConceptAsk"));
    create.mutate(
      {
        payerAccountIds: people.map((p) => p.accountId),
        amount: ticket.amount,
        concept,
        ...(ticket.fromId != null ? { requesterAccountId: ticket.fromId } : {}),
        ...(split ? { split: true, includeMe } : {}),
      },
      {
        onSuccess: (res: StarBankPaymentRequestGroup) =>
          setDone({ split, names: people.map((p) => p.name), amount: ticket.amount, each: res.requests[0]?.amount ?? shares.each }),
        onError: (e) => toast.error(apiError(e, t("pedir.failed"))),
      },
    );
  }

  function again() {
    setDone(null);
    setPeople([]);
    setIncludeMe(false);
    dispatch({ type: "again" });
  }

  if (done) {
    return (
      <div className="mx-auto w-full max-w-[30rem] min-[800px]:col-span-full">
        <RequestResult split={done.split} names={done.names} amount={done.amount} each={done.each} onBandeja={onBandeja} onAgain={again} onDone={onDone} />
      </div>
    );
  }

  return (
    <>
      <fieldset disabled={pending} className="contents">
        <div className={`${CELL_PEOPLE} flex flex-col gap-3`}>
          <Seg
            aria-label={t("pedir.how")}
            value={split ? "split" : "one"}
            onChange={(id) => changeSplit(id === "split")}
            options={[{ id: "one", label: t("pedir.toOne") }, { id: "split", label: t("pedir.toSplit") }]}
          />
          {split && people.length > 0 && (
            <div role="group" aria-label={t("pedir.pickedAria")} className="flex flex-wrap gap-2">
              {people.map((p) => (
                <button key={p.accountId} type="button" aria-label={t("pedir.drop", { name: p.name })}
                  onClick={() => setPeople((prev) => prev.filter((x) => x.accountId !== p.accountId))}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-sb-cob bg-sb-acc-soft py-0.5 pl-1 pr-3 text-[0.8125rem] font-semibold text-sb-fg">
                  <ContactAvatar name={p.name} type="MAIN" size={28} />
                  {p.name}
                  <Ico name="x" size={12} />
                </button>
              ))}
            </div>
          )}
          <RecipientPicker
            label={split ? t("pedir.whoSplit") : t("pedir.whoAsk")}
            value={split ? null : people[0] ?? null}
            recents={recents}
            onPick={pick}
            onClear={() => setPeople([])}
          />
          {split && people.length >= MAX_PAYERS && <p className="m-0 text-[0.78125rem] text-sb-fg-muted">{t("pedir.maxPeople", { count: MAX_PAYERS })}</p>}
        </div>
        <div className={CELL_DETAILS}>
          <AmountAndConcept ticket={ticket} dispatch={dispatch} amountLabel={split ? t("pedir.totalLabel") : undefined}>
            {split && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button type="button" role="checkbox" aria-checked={includeMe} onClick={() => setIncludeMe((v) => !v)}
                    className="inline-flex items-center gap-2.5 text-[0.84375rem] font-semibold text-sb-fg">
                    <span aria-hidden="true" className={cn("grid size-5 place-items-center rounded-md border", includeMe ? "border-sb-cob bg-sb-cob text-sb-ink" : "border-sb-border-strong bg-sb-surface")}>
                      {includeMe && <Ico name="check" size={12} />}
                    </span>
                    {t("pedir.includeMe")}
                  </button>
                  <span className="text-[0.8125rem] text-sb-fg-muted">{t("pedir.yourShare")} <Money value={shares.mine} className="font-bold text-sb-fg" /></span>
                </div>
                {shares.left > 0 && !includeMe && people.length > 0 && (
                  <p className="m-0 text-[0.78125rem] text-sb-fg-muted">{t("pedir.leftNote", { amount: money(shares.left) })}</p>
                )}
              </div>
            )}
            <AccountPicker label={t("pedir.receiveIn")} accounts={accounts} value={ticket.fromId} onChange={(id) => dispatch({ type: "from", id })} />
          </AmountAndConcept>
        </div>
      </fieldset>
      <RequestTicket
        split={split}
        names={people.map((p) => p.name)}
        amount={ticket.amount}
        concept={ticket.concept}
        to={people[0]?.name ?? null}
        receive={receive}
        shares={shares}
        includeMe={split && includeMe}
        blockers={blockers}
        pending={pending}
        onConfirm={submit}
      />
    </>
  );
}
