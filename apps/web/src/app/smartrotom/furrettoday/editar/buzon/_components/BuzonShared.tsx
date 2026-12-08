"use client";

import type { FurretSubmission } from "@boffmedia/shared";
import { useTranslations } from "next-intl";

import { apiErrorCodeFrom, userMessageFrom } from "@/services/boffAPI";

import { Button, EmptyState, Skeleton } from "../../../_components/ui";
import { LIMIT_REACHED } from "../../../_hooks/queries";
import { SaveFailureRow } from "../../_components/SaveFailureRow";

type Status = FurretSubmission["status"];

const TONE: Record<Status, string> = {
  winner: "bg-ft-yellow",
  finalist: "bg-ft-cyan",
  published: "bg-ft-yellow",
  pending: "bg-white",
  dropped: "bg-ft-paper-2",
};

/** The state chip of one submission. Text, never colour alone. */
export function StatusChip({ status, className }: { status: Status; className?: string }) {
  const t = useTranslations("furrettoday.buzon");
  return (
    <span
      className={[
        "font-ft-ui inline-flex items-center rounded-ft-pill border-2 border-ft-ink px-2.5 py-0.5 text-xs font-extrabold uppercase tracking-[0.06em] text-ft-ink",
        TONE[status],
        className ?? "",
      ].join(" ")}
    >
      {t(`status.${status}`)}
    </span>
  );
}

/**
 * What a failed decision says, where the card is. A 409 FURRET_LIMIT_REACHED
 * means the page was stale (the list has already been re-read, so the button
 * is disabled now): plain text, nothing to retry. Anything else gets the
 * shared failure row with «Reintentar».
 */
export function DecisionFailure({
  error,
  onRetry,
  busy,
}: {
  error: unknown;
  onRetry: () => void;
  busy: boolean;
}) {
  const t = useTranslations("furrettoday.buzon");
  if (!error) return null;
  if (apiErrorCodeFrom(error) === LIMIT_REACHED) {
    return (
      <p role="alert" className="text-sm font-bold leading-snug text-ft-bad">
        {t("limitStale")}
      </p>
    );
  }
  return <SaveFailureRow reason={userMessageFrom(error, t("decideError"))} onRetry={onRetry} busy={busy} />;
}

/** Skeleton, load failure or empty state of one tab; `null` when there are rows to show. */
export function TabStates({
  rows,
  isPending,
  error,
  onRetry,
  retrying,
  emptyTitle,
  emptyMessage,
}: {
  rows: FurretSubmission[] | undefined;
  isPending: boolean;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
  emptyTitle: string;
  emptyMessage: string;
}) {
  const t = useTranslations("furrettoday.buzon");
  if (isPending && !error) {
    return (
      <div aria-busy="true" className="grid grid-cols-3 gap-4 ftc-1000:grid-cols-2 ftc-600:grid-cols-1">
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (error || !rows) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-3 rounded-ft-md border-2 border-ft-bad bg-ft-pink-soft px-3.5 py-2.5"
      >
        <p className="min-w-0 flex-1 text-sm font-bold leading-snug text-ft-bad">{t("loadError")}</p>
        <Button variant="bad" size="sm" onClick={onRetry} disabled={retrying}>
          {t("loadRetry")}
        </Button>
      </div>
    );
  }
  if (rows.length === 0) return <EmptyState title={emptyTitle} message={emptyMessage} />;
  return null;
}
