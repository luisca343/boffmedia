"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { Button, Card, Ico, Skeleton } from "../ui";
import { LOGO } from "../Sidebar";

/** Skeleton shaped like Inicio: hero + chart, account cards, then the two columns. */
export function InicioSkeleton() {
  const t = useTranslations("starbank");
  return (
    <div role="status" aria-busy="true" aria-label={t("estados.loading")} className="flex flex-col gap-6 px-[var(--sb-px)] py-6">
      <div className="grid gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <Skeleton className="h-56 rounded-sb-lg" />
        <Skeleton className="h-56 rounded-sb-lg" />
      </div>
      <div className="flex gap-3.5 overflow-hidden">
        {[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 min-w-44 flex-1 rounded-sb-lg" />)}
      </div>
      <div className="grid gap-5 min-[1100px]:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)]">
        <Card className="gap-3 p-4">
          <Skeleton className="h-5 w-44" />
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <Skeleton className="size-9 rounded-full" />
              <Skeleton className="h-3.5 flex-1" />
              <Skeleton className="h-3.5 w-16" />
            </div>
          ))}
        </Card>
        <Skeleton className="h-44 rounded-sb-lg" />
      </div>
    </div>
  );
}

/** The accounts did not load: a real error, never a screen of zeros. */
export function InicioError({ onRetry, retrying }: { onRetry: () => void; retrying?: boolean }) {
  const t = useTranslations("starbank");
  return (
    <div className="px-[var(--sb-px)] py-6">
      <Card>
        <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
          <Ico name="alert" size={28} className="text-sb-warn" />
          <b className="text-[1.0625rem] text-sb-fg">{t("estados.errorTitle")}</b>
          <p className="m-0 max-w-[32rem] text-[0.875rem] text-sb-fg-muted">{t("estados.errorBody")}</p>
          <Button variant="accent" loading={retrying} onClick={onRetry}>
            <Ico name="refresh" size={16} /> {t("common.retry")}
          </Button>
        </div>
      </Card>
    </div>
  );
}

/**
 * The player has no account yet. Teras opens the main account the first time they join the
 * server, so there is no create button here: only the three steps and a way to check again.
 */
export function NoAccountGate({ onRetry, retrying }: { onRetry: () => void; retrying?: boolean }) {
  const t = useTranslations("starbank");
  return (
    <div className="grid min-h-full place-items-center px-[var(--sb-px)] py-10">
      <div className="flex w-full max-w-[34rem] flex-col items-center gap-4 rounded-sb-lg border border-sb-border bg-sb-surface p-8 text-center shadow-sb-2">
        <img src={LOGO} alt="" width={56} height={56} className="size-14 rounded-xl" />
        <h1 className="m-0 font-sb-display text-[1.5rem] font-bold tracking-[-0.02em] text-sb-fg">{t("estados.gateTitle")}</h1>
        <p className="m-0 text-[0.9375rem] text-sb-fg-2">{t("estados.gateBody")}</p>
        <ol className="m-0 flex list-none flex-col gap-2.5 p-0 text-left text-[0.875rem] text-sb-fg">
          {(["gateStep1", "gateStep2", "gateStep3"] as const).map((k, i) => (
            <li key={k} className="flex items-start gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-sb-acc-soft text-[0.75rem] font-bold text-sb-acc">{i + 1}</span>
              <span className="pt-px">{t(`estados.${k}`)}</span>
            </li>
          ))}
        </ol>
        <Button variant="accent" loading={retrying} onClick={onRetry}>
          <Ico name="refresh" size={16} /> {t("estados.gateRetry")}
        </Button>
      </div>
    </div>
  );
}
