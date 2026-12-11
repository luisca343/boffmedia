"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import useStarBank from "../_hooks/useStarBank";
import { useMovements } from "../_hooks/queries";
import { Button, Card, Ico, Skeleton, useMoney } from "../_components/ui";
import { AccountList } from "../_components/cuentas/AccountList";
import { AccountDetail } from "../_components/cuentas/AccountDetail";
import { ArchiveSheet } from "../_components/cuentas/ArchiveSheet";
import { AccountSheet } from "../_components/cuentas/AccountSheet";
import { InviteSheet } from "../_components/cuentas/InviteSheet";
import { TxDetail } from "../_components/TxDetail";
import { dailyBalanceSeries } from "../_utils/analytics";
import type { Movement } from "../_types";

const DAY = 86_400_000;

function startOfDayISO(daysAgo: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() - daysAgo * DAY).toISOString();
}

function Cuentas() {
  const t = useTranslations("starbank");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { money } = useMoney();
  const { uuid, accounts, main, total, count, isLoading, error, refetch, isFetching } = useStarBank();
  const from = React.useMemo(() => startOfDayISO(89), []);
  const { movements } = useMovements(uuid, accounts, { from, enabled: accounts.length > 0 });
  const [sheet, setSheet] = React.useState<"new" | "edit" | "archive" | "invite" | null>(sp.get("nueva") ? "new" : null);
  const [open, setOpen] = React.useState<Movement | null>(null);

  const wanted = Number(sp.get("cuenta"));
  const selected = accounts.find((a) => a.id === wanted) ?? main ?? accounts[0] ?? null;

  const select = React.useCallback((id: number) => {
    router.replace(`${pathname}?cuenta=${id}`, { scroll: false });
  }, [router, pathname]);

  // "?nueva=1" (from Inicio) opened the sheet once; drop it so a reload does not reopen it.
  React.useEffect(() => {
    if (!sp.get("nueva")) return;
    const qs = new URLSearchParams(sp.toString());
    qs.delete("nueva");
    router.replace(qs.toString() ? `${pathname}?${qs.toString()}` : pathname, { scroll: false });
  }, [sp, router, pathname]);

  const lastMovementAt = React.useMemo(() => {
    const map = new Map<number, number>();
    for (const m of movements) {
      const ts = +new Date(m.date);
      for (const id of new Set([m.raw.from, m.raw.to])) if ((map.get(id) ?? 0) < ts) map.set(id, ts);
    }
    return map;
  }, [movements]);

  const mine = React.useMemo(
    () => (selected ? movements.filter((m) => m.raw.from === selected.id || m.raw.to === selected.id) : []),
    [movements, selected],
  );
  const series = React.useMemo(
    () => (selected ? dailyBalanceSeries(mine, selected.balance, 30, { scope: selected.id }).map((d) => d.balance) : []),
    [mine, selected],
  );

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 px-[var(--sb-px)] py-6" aria-busy="true" aria-label={t("estados.loading")}>
        <Skeleton className="h-9 w-48" />
        <div className="grid gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"><Skeleton className="h-72" /><Skeleton className="h-96" /></div>
      </div>
    );
  }
  if (error && accounts.length === 0) {
    return (
      <div className="px-[var(--sb-px)] py-6">
        <Card>
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-10 text-center">
            <Ico name="alert" size={26} className="text-sb-warn" />
            <b className="text-sb-fg">{t("estados.errorTitle")}</b>
            <Button variant="accent" loading={isFetching} onClick={() => void refetch()}><Ico name="refresh" size={16} /> {t("common.retry")}</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 px-[var(--sb-px)] py-6">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h1 className="m-0 font-sb-display text-[1.75rem] font-bold tracking-[-0.02em] text-sb-fg">{t("cuenta.title")}</h1>
          <p className="m-0 mt-1 text-[0.84375rem] text-sb-fg-muted">{t("cuenta.summary", { count, total: money(total) })}</p>
        </div>
        <Button variant="neutral" onClick={() => setSheet("new")}><Ico name="plus" size={16} /> {t("cuenta.newAccount")}</Button>
      </header>

      <div className="grid items-start gap-5 min-[1100px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <AccountList accounts={accounts} selectedId={selected?.id ?? null} lastMovementAt={lastMovementAt} onSelect={select} onNew={() => setSheet("new")} />
        {selected && (
          <AccountDetail
            uuid={uuid ?? ""}
            accounts={accounts}
            account={selected}
            series={series}
            rows={mine.slice(0, 6)}
            onOpen={setOpen}
            onEdit={() => setSheet("edit")}
            onArchive={() => setSheet("archive")}
            onInvite={() => setSheet("invite")}
          />
        )}
      </div>

      {sheet === "archive" && uuid && selected && (
        <ArchiveSheet uuid={uuid} account={selected} onClose={() => setSheet(null)} onDone={() => { if (main) select(main.id); }} />
      )}
      {sheet === "invite" && uuid && selected && (
        <InviteSheet uuid={uuid} account={selected} selfAccountId={main?.id ?? null} onClose={() => setSheet(null)} />
      )}
      {(sheet === "new" || sheet === "edit") && uuid && (
        <AccountSheet
          uuid={uuid}
          mainId={main?.id ?? null}
          account={sheet === "edit" ? selected ?? undefined : undefined}
          onClose={() => setSheet(null)}
          onDone={(a) => { if (sheet === "new" && a?.id) select(a.id); }}
        />
      )}
      {open && <TxDetail movement={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function CuentasPage() {
  return (
    <React.Suspense fallback={null}>
      <Cuentas />
    </React.Suspense>
  );
}
