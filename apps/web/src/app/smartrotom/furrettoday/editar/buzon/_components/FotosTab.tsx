"use client";

import { useFormat } from "@boffmedia/ui/useFormat";
import { useTranslations } from "next-intl";
import type { FurretSubmission } from "@boffmedia/shared";

import { Button } from "../../../_components/ui";
import { useDecideSubmission, useSubmissions } from "../../../_hooks/queries";
import { DecisionFailure, StatusChip, TabStates } from "./BuzonShared";

const MAX_FINALISTS = 2;

/** Redacción › Buzón › Fotos: pick the winner, at most two finalists, drop the rest. */
export function FotosTab() {
  const t = useTranslations("furrettoday.buzon");
  const query = useSubmissions("foto");
  const rows = query.data;
  const finalists = (rows ?? []).filter((r) => r.status === "finalist").length;
  const winner = (rows ?? []).find((r) => r.status === "winner");
  const pending = (rows ?? []).filter((r) => r.status === "pending").length;

  return (
    <div className="flex flex-col gap-4">
      {rows && rows.length > 0 ? (
        <p role="status" className="font-ft-deck text-lg italic">
          {winner ? t("fotosWinner", { name: winner.username ?? "—" }) : t("fotosNoWinner")}
          {" · "}
          {t("fotosFinalists", { count: finalists, max: MAX_FINALISTS })}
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
        emptyTitle={t("fotosEmptyTitle")}
        emptyMessage={t("fotosEmptyMessage")}
      />
      {rows && rows.length > 0 ? (
        <ul className="grid grid-cols-3 items-start gap-4 ftc-1000:grid-cols-2 ftc-600:grid-cols-1 ftw-2300:grid-cols-4 ftw-3200:grid-cols-5">
          {rows.map((row) => (
            <li key={row.id}>
              <PhotoCard row={row} finalistsFull={finalists >= MAX_FINALISTS} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function PhotoCard({ row, finalistsFull }: { row: FurretSubmission; finalistsFull: boolean }) {
  const t = useTranslations("furrettoday.buzon");
  const { date } = useFormat();
  const decide = useDecideSubmission("foto");
  const busy = decide.isPending;

  // Pressing the status a photo already has sends it back to pending (server-side toggle).
  const set = (status: "winner" | "finalist" | "dropped") => () => {
    decide.mutate({ id: row.id, data: { status } });
  };
  const last = decide.variables?.data.status;
  const retry = () => decide.mutate({ id: row.id, data: { status: last ?? "pending" } });

  const isFinalist = row.status === "finalist";
  const finalistBlocked = finalistsFull && !isFinalist;

  return (
    <article
      className={[
        "border-ft flex flex-col gap-2 rounded-ft-md border-ft-ink p-3 shadow-ft-pop-sm",
        row.status === "dropped" ? "bg-ft-paper-2" : "bg-white",
      ].join(" ")}
    >
      <div className="relative border-[3px] border-ft-ink">
        <img
          src={row.imageUrl ?? ""}
          alt={t("photoAlt", { name: row.username ?? "—" })}
          loading="lazy"
          className="block aspect-[16/10] w-full object-cover"
        />
        <StatusChip status={row.status} className="absolute left-2 top-2" />
      </div>
      {row.text ? <p className="font-ft-deck text-base font-bold leading-snug">{row.text}</p> : null}
      <p className="mi text-xs text-ft-deck">
        {row.username ?? "—"} · {date(new Date(row.createdAt), { day: "numeric", month: "short" })}
      </p>
      <div className="flex flex-wrap items-start gap-1.5">
        <Button
          variant={row.status === "winner" ? "neutral" : "ghost"}
          size="sm"
          aria-pressed={row.status === "winner"}
          disabled={busy}
          onClick={set("winner")}
          className="border-2 shadow-none"
        >
          {t("winner")}
        </Button>
        <Button
          variant={isFinalist ? "cyan" : "ghost"}
          size="sm"
          aria-pressed={isFinalist}
          disabled={busy || finalistBlocked}
          aria-describedby={finalistBlocked ? `foto-${row.id}-limit` : undefined}
          onClick={set("finalist")}
          className="border-2 shadow-none"
        >
          {t("finalist")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={set("dropped")}
          className="border-2 shadow-none"
        >
          {row.status === "dropped" ? t("recover") : t("drop")}
        </Button>
      </div>
      {finalistBlocked ? (
        <p id={`foto-${row.id}-limit`} className="text-xs font-semibold leading-snug text-ft-deck">
          {t("finalistsFull")}
        </p>
      ) : null}
      <DecisionFailure error={decide.error} onRetry={retry} busy={busy} />
    </article>
  );
}
