"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { Button, Ico, Money, useMoney } from "../ui";
import { CELL_TICKET } from "./EnviarForm";
import type { RequestBlockerKey, SplitShares } from "../../_utils/requests";

const SHELL = "flex flex-col gap-4 self-start rounded-sb-lg border border-sb-border bg-sb-surface p-6 shadow-sb-2";

/** "Ash, Brisa y Ortiga" in the player's language. */
export function useNames() {
  const locale = useLocale();
  return React.useCallback((names: readonly string[]) => new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(names), [locale]);
}

/**
 * The ticket beside Pedir / Dividir: what is about to be asked, why it cannot be yet, and the
 * one confirm button. Nothing moves money here: the request waits in the payer's Bandeja.
 */
export function RequestTicket({ split, names, amount, concept, to, receive, shares, includeMe, blockers, pending, onConfirm }: {
  split: boolean;
  /** Payers' names, in the order they were picked. */
  names: readonly string[];
  /** Whole ₽: the amount owed (Pedir) or the total (Dividir). */
  amount: number;
  concept: string;
  /** Pedir: the payer's name, when picked. */
  to: string | null;
  receive: StarBankAccount | null;
  shares: SplitShares;
  includeMe: boolean;
  blockers: readonly RequestBlockerKey[];
  pending: boolean;
  onConfirm: () => void;
}) {
  const t = useTranslations("starbank");
  const { money } = useMoney();
  const offline = blockers.includes("offline");
  const first = blockers.find((b) => b !== "offline");

  const rows: Array<[string, React.ReactNode]> = split
    ? [
        [t("pedir.rowTotal"), <Money key="total" value={amount} />],
        [t("pedir.rowBetween"), t(includeMe ? "pedir.betweenMe" : "pedir.between", { count: shares.n })],
        [t("pedir.rowEach"), <Money key="each" value={shares.each} />],
        [t("pedir.rowMine"), <Money key="mine" value={shares.mine} />],
        ...(receive ? [[t("pedir.rowReceiveIn"), receive.name] as [string, React.ReactNode]] : []),
      ]
    : [
        [t("pedir.rowTo"), to ?? t("pedir.unpicked")],
        ...(receive ? [[t("pedir.rowReceives"), receive.name] as [string, React.ReactNode]] : []),
        [t("pagos.rowConcept"), concept.trim() || t("pedir.noConcept")],
        [t("pedir.rowWhen"), t("pedir.whenPaid")],
      ];

  const label = pending
    ? t("pagos.sending")
    : split
      ? names.length > 0 ? t("pedir.confirmSplit", { amount: money(shares.each), count: names.length }) : t("pedir.confirmSplitEmpty")
      : amount > 0 ? t("pedir.confirmAsk", { amount: money(amount) }) : t("pedir.confirmAskEmpty");

  return (
    <aside aria-live="polite" className={`${CELL_TICKET} flex flex-col gap-4 self-start rounded-sb-lg border border-sb-border bg-sb-surface p-5 shadow-sb-2`}>
      <h2 className="m-0 font-sb-display text-[1rem] font-bold text-sb-fg">{split ? t("pedir.ticketSplit") : t("pedir.ticketAsk")}</h2>
      <Money value={amount} className="font-sb-display text-[2.5rem] font-extrabold leading-none tracking-[-0.04em] text-sb-fg" />
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 border-t border-dashed border-sb-border-strong pt-3.5 text-[0.84375rem]">
        {rows.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="text-sb-fg-muted">{k}</dt>
            <dd className="m-0 truncate text-right font-semibold text-sb-fg">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      {first && <p className="m-0 text-[0.8125rem] text-sb-fg-muted">{t(`pedir.blocker.${first}`)}</p>}
      {offline && (
        <div role="status" className="flex items-start gap-2.5 rounded-sb-sm bg-sb-warn-soft p-3 text-[0.8125rem] text-sb-fg">
          <Ico name="wifiOff" size={16} className="mt-0.5 shrink-0 text-sb-warn" />
          <span>{t("pedir.offlineLine")}</span>
        </div>
      )}
      <Button variant="gold" size="lg" className="w-full" loading={pending} disabled={blockers.length > 0 || pending} onClick={onConfirm}>
        {label}
      </Button>
    </aside>
  );
}

/** "Solicitud enviada" / "Gasto dividido": shown once the server created the request(s). */
export function RequestResult({ split, names, amount, each, onBandeja, onAgain, onDone }: {
  split: boolean;
  names: readonly string[];
  /** Pedir: the amount asked. */
  amount: number;
  /** Dividir: what each payer was asked. */
  each: number;
  onBandeja: () => void;
  onAgain: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("starbank");
  const { money } = useMoney();
  const joined = useNames()(names);
  return (
    <aside role="status" className={SHELL}>
      <span className="grid size-12 place-items-center rounded-full bg-sb-pos-soft text-sb-pos"><Ico name="check" size={24} /></span>
      <h2 className="m-0 font-sb-display text-[1.25rem] font-bold text-sb-fg">{split ? t("pedir.doneSplit") : t("pedir.doneAsk")}</h2>
      <Money value={split ? each : amount} className="font-sb-display text-[2.5rem] font-extrabold leading-none tracking-[-0.04em] text-sb-fg" />
      <p className="m-0 text-[0.875rem] text-sb-fg-2">
        {split ? t("pedir.doneSplitSub", { names: joined, count: names.length, amount: money(each) }) : t("pedir.doneAskSub", { name: joined })}
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="neutral" onClick={onBandeja}>{t("pedir.seeBandeja")}</Button>
        <Button variant="neutral" onClick={onAgain}>{t("pedir.again")}</Button>
      </div>
      <Button variant="accent" size="lg" className="w-full" onClick={onDone}>{t("common.done")}</Button>
    </aside>
  );
}
