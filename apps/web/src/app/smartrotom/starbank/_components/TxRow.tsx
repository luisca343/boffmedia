"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { ContactAvatar, Money } from "./ui";
import { CATEGORIES } from "../_utils/categories";
import { fmtTime, fmtDate } from "../_utils/format";
import type { Movement } from "../_types";
import useStarBank from "../_hooks/useStarBank";
import { isSharedAccount } from "../_utils/shared";

/** A row is new when it landed after the player last marked things as seen. */
export function isNewSince(m: Pick<Movement, "date">, lastVisitAt: number | null): boolean {
  return lastVisitAt != null && +new Date(m.date) > lastVisitAt;
}

/**
 * The words a movement row shows, one source for the list, the feed, the calendar and the
 * account panel. Title = the other side; sub = the concept. A move between the player's own
 * accounts reads "A <cuenta>".
 */
export function useMovementText() {
  const t = useTranslations("starbank");
  const { accounts } = useStarBank();
  return React.useCallback(
    (m: Movement) => {
      // The row's source account decides: a solo account never shows who paid, and the API only
      // names the actor to callers linked to that source.
      const source = accounts.find((a) => a.id === m.raw.from);
      const shared = source ? isSharedAccount(source) : false;
      const madeBy = !shared || !m.raw.actorName ? "" : m.raw.actorIsYou ? t("recibo.you") : m.raw.actorName;
      const byline = !madeBy ? "" : m.raw.actorIsYou ? t("movimientos.byYou") : t("movimientos.byActor", { name: madeBy });
      return {
        title: m.internal ? t("movimientos.toAccount", { name: m.counterparty }) : m.counterparty,
        sub: [m.reason, byline].filter(Boolean).join(" · "),
        madeBy,
        account: m.accountName || t("movimientos.archivedAccount"),
        sr: m.internal ? t("movimientos.srInternal") : m.direction === "in" ? t("movimientos.srIn") : t("movimientos.srOut"),
      };
    },
    [t, accounts],
  );
}

/** The ± amount of a movement: green for money in, plain for money out, muted for a move between own accounts. */
export function MovementAmount({ m, className }: { m: Movement; className?: string }) {
  const text = useMovementText()(m);
  return (
    <span className={cn("whitespace-nowrap font-extrabold", m.internal ? "text-sb-fg-muted" : m.direction === "in" ? "text-sb-pos" : "text-sb-fg", className)}>
      <span className="sr-only">{text.sr} </span>
      {m.internal ? <Money value={m.amount} /> : <Money value={m.direction === "in" ? m.amount : -m.amount} signed />}
    </span>
  );
}

export function MovementAvatar({ m, size = 36 }: { m: Movement; size?: number }) {
  return <ContactAvatar name={m.counterparty} type={m.counterpartyType} image={m.raw.displayImage} id={m.counterpartyAccountId ?? undefined} size={size} />;
}

type Variant = "table" | "feed" | "compact";

/** The gold bar on the left edge that marks a row as new since the last visit. */
const NEW_BAR = "before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r before:bg-sb-gold";

/**
 * One movement.
 *  - `table`: the Movimientos list row (date, who, category, account, amount, balance).
 *  - `feed`: the Actividad row on Inicio.
 *  - `compact`: avatar, title, amount and a day or time (calendar day panel, account panel).
 */
export function TxRow({ movement: m, variant = "table", isNew = false, selected = false, onClick, trailing, docked = false }: {
  movement: Movement;
  variant?: Variant;
  /** table only: the receipt is docked beside the list, so Cuenta and Saldo wait for 1900 px. */
  docked?: boolean;
  isNew?: boolean;
  selected?: boolean;
  onClick?: (m: Movement) => void;
  /** compact only: the small text under the amount (defaults to the time). */
  trailing?: string;
}) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const text = useMovementText()(m);
  const cat = CATEGORIES[m.category];
  const catLabel = t(cat.labelKey);
  const day = fmtDate(m.date, "short", locale);
  const time = fmtTime(m.date, locale);
  const newSr = isNew ? <span className="sr-only">{t("inicio.newSr")} </span> : null;
  const base = cn("relative w-full text-left transition-colors hover:bg-sb-surface-2", selected && "bg-sb-acc-soft hover:bg-sb-acc-soft", isNew && NEW_BAR);

  if (variant === "table") {
    return (
      <button
        type="button"
        onClick={() => onClick?.(m)}
        className={cn(base, "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 border-t border-sb-border px-[var(--sb-px)] py-2.5 min-[700px]:grid-cols-[5.5rem_minmax(0,1fr)_9rem_8.5rem]", docked ? "min-[1900px]:grid-cols-[5.5rem_minmax(0,1fr)_9rem_9rem_8.5rem_7rem]" : "min-[1100px]:grid-cols-[5.5rem_minmax(0,1fr)_9rem_9rem_8.5rem_7rem]")}
      >
        <span className="hidden text-[0.8125rem] text-sb-fg-muted min-[700px]:block">
          {day}
          <span className="block text-[0.75rem] text-sb-fg-subtle">{time}</span>
        </span>
        <span className="col-start-1 row-start-1 flex min-w-0 items-center gap-3 min-[700px]:col-start-2">
          <MovementAvatar m={m} />
          <span className="min-w-0">
            <span className="block truncate text-[0.875rem] font-bold text-sb-fg">{newSr}{text.title}</span>
            <span className="block truncate text-[0.78125rem] text-sb-fg-muted">{text.sub}</span>
            <span className="block truncate text-[0.75rem] text-sb-fg-subtle min-[700px]:hidden">{day}, {time} · {catLabel}</span>
          </span>
        </span>
        <span className="hidden truncate text-[0.8125rem] text-sb-fg-2 min-[700px]:block">{catLabel}</span>
        <span className={cn("hidden truncate text-[0.8125rem] text-sb-fg-muted", docked ? "min-[1900px]:block" : "min-[1100px]:block")}>{text.account}</span>
        <MovementAmount m={m} className={cn("col-start-3 row-start-1 text-right text-[0.9375rem] min-[700px]:col-start-4", docked ? "min-[1900px]:col-start-5" : "min-[1100px]:col-start-5")} />
        <span className={cn("hidden text-right text-[0.8125rem] tabular-nums text-sb-fg-muted", docked ? "min-[1900px]:block" : "min-[1100px]:block")}>
          <Money value={m.balanceAfter} />
        </span>
      </button>
    );
  }

  if (variant === "feed") {
    return (
      <button
        type="button"
        onClick={() => onClick?.(m)}
        className={cn(base, "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-px rounded-[0.875rem] px-3 py-2")}
      >
        <span className="row-span-2"><MovementAvatar m={m} /></span>
        <span className="flex min-w-0 items-baseline gap-2 font-bold text-sb-fg">
          <span className="truncate text-[0.875rem]">{newSr}{text.title}</span>
        </span>
        <MovementAmount m={m} className="text-right text-[0.9375rem]" />
        <span className="truncate text-[0.78125rem] text-sb-fg-muted">{time} · {text.sub}</span>
        <span className="truncate text-right text-[0.78125rem] text-sb-fg-muted">{text.account}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onClick?.(m)}
      className={cn(base, "grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 border-t border-sb-border px-4 py-2.5")}
    >
      <MovementAvatar m={m} />
      <span className="min-w-0">
        <span className="block truncate text-[0.875rem] font-bold text-sb-fg">{newSr}{text.title}</span>
        <span className="block truncate text-[0.78125rem] text-sb-fg-muted">{text.sub}</span>
      </span>
      <span className="text-right">
        <MovementAmount m={m} className="block text-[0.875rem]" />
        <span className="block text-[0.71875rem] text-sb-fg-subtle">{trailing ?? time}</span>
      </span>
    </button>
  );
}

/** The little gold bar + words that explain the bar on new rows. */
export function NewLegend({ className }: { className?: string }) {
  const t = useTranslations("starbank");
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sb-goldt", className)}>
      <i aria-hidden="true" className="h-3.5 w-[3px] rounded bg-sb-gold" />
      {t("movimientos.newSince")}
    </span>
  );
}
