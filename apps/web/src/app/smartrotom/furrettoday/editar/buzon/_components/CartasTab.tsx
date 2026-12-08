"use client";

import { useRef, useState } from "react";
import { useFormat } from "@boffmedia/ui/useFormat";
import { useTranslations } from "next-intl";
import type { FurretSubmission } from "@boffmedia/shared";

import { Button, Field, Textarea } from "../../../_components/ui";
import { useDecideSubmission, useSubmissions } from "../../../_hooks/queries";
import { DecisionFailure, StatusChip, TabStates } from "./BuzonShared";

const MAX_PUBLISHED = 2;
const MAX_REPLY = 160;

/** Redacción › Buzón › Cartas: write Furret's reply, publish at most two, drop the rest. */
export function CartasTab() {
  const t = useTranslations("furrettoday.buzon");
  const query = useSubmissions("carta");
  const rows = query.data;
  const published = (rows ?? []).filter((r) => r.status === "published").length;
  const pending = (rows ?? []).filter((r) => r.status === "pending").length;

  return (
    <div className="flex flex-col gap-4">
      {rows && rows.length > 0 ? (
        <p role="status" className="font-ft-deck text-lg italic">
          {t("cartasPublished", { count: published, max: MAX_PUBLISHED })}
          {" · "}
          {t("fotosPending", { count: pending })}
        </p>
      ) : null}
      <TabStates
        rows={rows}
        isPending={query.isPending}
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
        emptyTitle={t("cartasEmptyTitle")}
        emptyMessage={t("cartasEmptyMessage")}
      />
      {rows && rows.length > 0 ? (
        <ul className="grid grid-cols-2 items-start gap-4 ftc-1000:grid-cols-1 ftw-2300:grid-cols-3 ftw-3200:grid-cols-4">
          {rows.map((row) => (
            <li key={row.id}>
              <LetterCard row={row} publishedFull={published >= MAX_PUBLISHED} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function LetterCard({ row, publishedFull }: { row: FurretSubmission; publishedFull: boolean }) {
  const t = useTranslations("furrettoday.buzon");
  const { date } = useFormat();
  const decide = useDecideSubmission("carta");
  const busy = decide.isPending;
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const [reply, setReply] = useState(row.reply ?? "");
  const [error, setError] = useState<string | null>(null);

  const isPublished = row.status === "published";
  const blocked = publishedFull && !isPublished;
  const last = useRef<() => void>(() => undefined);

  const run = (fn: () => void) => () => {
    last.current = fn;
    fn();
  };

  const publish = run(() => {
    const clean = reply.trim();
    if (!clean) {
      setError(t("errReply"));
      areaRef.current?.focus();
      return;
    }
    setError(null);
    decide.mutate({ id: row.id, data: { status: "published", reply: clean } });
  });
  // Same status again = back to pending (retire / recover).
  const retire = run(() => decide.mutate({ id: row.id, data: { status: "published" } }));
  const drop = run(() => decide.mutate({ id: row.id, data: { status: "dropped" } }));

  return (
    <article
      className={[
        "border-ft flex flex-col gap-2.5 rounded-ft-md border-ft-ink p-3.5 shadow-ft-pop-sm",
        row.status === "dropped" ? "bg-ft-paper-2" : "bg-white",
      ].join(" ")}
    >
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip status={row.status} />
        <span className="mi text-xs text-ft-deck">
          {row.username ?? "—"} · {date(new Date(row.createdAt), { day: "numeric", month: "short" })}
        </span>
      </div>
      <p className="text-base font-bold leading-snug">{row.text}</p>
      <Field label={t("replyLabel")} error={error} counter={{ n: reply.length, max: MAX_REPLY }}>
        <Textarea
          ref={areaRef}
          size="sm"
          rows={2}
          // The kit's Textarea merges pill and box radius by string order; the pill wins.
          className="!rounded-ft-md"
          value={reply}
          maxLength={MAX_REPLY}
          disabled={isPublished || busy}
          placeholder={t("replyPh")}
          onChange={(e) => {
            setReply(e.target.value);
            if (error) setError(null);
          }}
        />
      </Field>
      <div className="flex flex-wrap items-start gap-1.5">
        {isPublished ? (
          <Button variant="ghost" size="sm" disabled={busy} onClick={retire} className="border-2 shadow-none">
            {t("retire")}
          </Button>
        ) : row.status === "pending" ? (
          <Button
            variant="neutral"
            size="sm"
            disabled={busy || blocked}
            aria-describedby={blocked ? `carta-${row.id}-limit` : undefined}
            onClick={publish}
            className="border-2 shadow-none"
          >
            {t("publish")}
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" disabled={busy} onClick={drop} className="border-2 shadow-none">
          {row.status === "dropped" ? t("recover") : t("drop")}
        </Button>
      </div>
      {blocked && row.status === "pending" ? (
        <p id={`carta-${row.id}-limit`} className="text-xs font-semibold leading-snug text-ft-deck">
          {t("publishedFull")}
        </p>
      ) : null}
      <DecisionFailure error={decide.error} onRetry={() => last.current()} busy={busy} />
    </article>
  );
}
