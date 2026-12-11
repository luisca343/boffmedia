"use client";
import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { ApiError } from "@/services/http/core";
import { useApiError } from "@/hooks/useApiError";
import useStarBank from "../_hooks/useStarBank";
import { useConnection } from "../_hooks/useConnection";
import { useAccountMembers, useMovements, useRecipients, useTransferMutation } from "../_hooks/queries";
import { Seg, Skeleton } from "../_components/ui";
import { CELL_TICKET, EnviarForm } from "../_components/pagos/EnviarForm";
import { MoverForm } from "../_components/pagos/MoverForm";
import { PedirFlow } from "../_components/pagos/PedirFlow";
import { Ticket as TicketCard } from "../_components/pagos/Ticket";
import { PayResult } from "../_components/pagos/PayResult";
import { InicioError, NoAccountGate } from "../_components/inicio/InicioStates";
import { TxDetail } from "../_components/TxDetail";
import { recentsFrom, type Recent } from "../_utils/movements";
import { canReceiveRequests, isMiembro, limitsFor } from "../_utils/shared";
import { canConfirm, newTicket, ticketBlockers, ticketReducer, transferBody, type Ticket, type TicketAction, type TicketFailure, type TicketMode } from "../_utils/ticket";
import type { Movement } from "../_types";

const BASE = "/smartrotom/starbank";
const DAY = 86_400_000;

function startOfDayISO(daysAgo: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() - daysAgo * DAY).toISOString();
}

function intParam(sp: URLSearchParams, key: string): number | null {
  const n = Number(sp.get(key));
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
}

// useReducer wants (state, action); the util's third parameter (key minting) stays for its tests.
const reduce = (s: Ticket, a: TicketAction): Ticket => ticketReducer(s, a);

function Pagos() {
  const t = useTranslations("starbank");
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const { uuid, accounts, main, isLoading, error, refetch, isFetching } = useStarBank();
  const { offline } = useConnection();
  const transfer = useTransferMutation(uuid);
  const apiError = useApiError();

  const from90 = React.useMemo(() => startOfDayISO(89), []);
  const { movements } = useMovements(uuid, accounts, { from: from90, enabled: accounts.length > 0 });
  const recents: Recent[] = React.useMemo(() => recentsFrom(movements, 4), [movements]);

  // Prefill from the address: ?modo=enviar|pedir|dividir|mover &de=<cuenta> &a=<cuenta> &para=<jugador> &importe= &concepto=
  // "dividir" is the Pedir tab with Dividir un gasto selected.
  const modo = sp.get("modo");
  const view: "enviar" | "pedir" | "mover" = modo === "mover" ? "mover" : modo === "pedir" || modo === "dividir" ? "pedir" : "enviar";
  const splitView = modo === "dividir";
  const modoParam: TicketMode = view === "mover" ? "mover" : "enviar";
  const para = sp.get("para")?.trim() ?? "";
  const [ticket, dispatch] = React.useReducer(
    reduce,
    undefined,
    () => newTicket({
      mode: modoParam,
      fromId: intParam(sp, "de"),
      toId: intParam(sp, "a"),
      amount: intParam(sp, "importe") ?? 0,
      concept: (sp.get("concepto") ?? "").slice(0, 60),
    }),
  );
  const [open, setOpen] = React.useState<Movement | null>(null);

  // The paying account defaults to the main one once the accounts are here.
  React.useEffect(() => {
    if (ticket.fromId == null && main) dispatch({ type: "from", id: main.id });
  }, [ticket.fromId, main]);

  // The sidebar's "Mover" / "Enviar" change the mode through the address.
  React.useEffect(() => {
    if (ticket.status === "draft" && ticket.mode !== modoParam) dispatch({ type: "mode", mode: modoParam });
  }, [modoParam]);

  // "Repetir pago" names the player: find them once and select them.
  const prefilled = React.useRef(false);
  const found = useRecipients(modoParam === "enviar" ? para : "");
  React.useEffect(() => {
    if (prefilled.current || !para || ticket.recipient) return;
    const hit = found.data?.find((r) => r.name.toLowerCase() === para.toLowerCase());
    if (hit) {
      prefilled.current = true;
      dispatch({ type: "recipient", recipient: { name: hit.name, accountId: hit.accountId } });
    }
  }, [found.data, para, ticket.recipient]);

  // A Miembro of a shared account pays up to their daily limit minus what they spent today.
  const payingAs = accounts.find((a) => a.id === ticket.fromId);
  const membersOfPayer = useAccountMembers(payingAs && isMiembro(payingAs) ? payingAs.id : null);
  const limits = React.useMemo(
    () => limitsFor(ticket.fromId, membersOfPayer.data?.members.find((m) => m.isYou)),
    [ticket.fromId, membersOfPayer.data],
  );
  // Pedir lands on an account the player owns, never on one they only use as a Miembro.
  const requestAccounts = React.useMemo(() => canReceiveRequests(accounts), [accounts]);

  const blockerCtx = React.useMemo(() => ({ accounts, offline, limits }), [accounts, offline, limits]);
  const blockers = ticketBlockers(ticket, blockerCtx);
  const pending = ticket.status === "pending" || transfer.isPending;

  function send() {
    const body = transferBody(ticket, { enviar: t("pagos.defaultConceptSend"), mover: t("pagos.defaultConceptMove") });
    if (!body || transfer.isPending) return;
    transfer.mutate(
      { ...body, idempotencyKey: ticket.key },
      {
        onSuccess: (res) => dispatch({ type: "success", transactionId: res.transactionId }),
        onError: (e) => {
          // No ApiError = no answer at all: either we were offline, or the answer got lost.
          const failure: TicketFailure =
            !(e instanceof ApiError) ? { kind: offline ? "offline" : "lost" }
              : e.code === "BANK_IDEMPOTENCY_CONFLICT" ? { kind: "replayed" }
                : { kind: "server", reason: apiError(e, "") || undefined };
          dispatch({ type: "fail", failure });
        },
      },
    );
  }
  function confirm() {
    if (!canConfirm(ticket, blockerCtx) || transfer.isPending) return;
    dispatch({ type: "submit" });
    send();
  }
  function retry() {
    // Same ticket, same key: the server replays the original result instead of charging twice.
    dispatch({ type: "retry" });
    send();
  }
  function setMode(id: string) {
    const next = id === "mover" ? "mover" : id === "pedir" ? "pedir" : "enviar";
    if (next !== "pedir") dispatch({ type: "mode", mode: next });
    router.replace(next === "enviar" ? pathname : `${pathname}?modo=${next}`, { scroll: false });
  }
  function setSplit(split: boolean) {
    router.replace(`${pathname}?modo=${split ? "dividir" : "pedir"}`, { scroll: false });
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4 px-[var(--sb-px)] py-6" aria-busy="true" aria-label={t("estados.loading")}>
        <Skeleton className="h-9 w-48" />
        <div className="grid gap-5 min-[800px]:grid-cols-[minmax(0,1fr)_16.5rem] min-[1100px]:grid-cols-[minmax(0,1fr)_22rem]"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
      </div>
    );
  }
  if (error && accounts.length === 0) return <InicioError onRetry={() => void refetch()} retrying={isFetching} />;
  if (accounts.length === 0) return <NoAccountGate onRetry={() => void refetch()} retrying={isFetching} />;

  const done = ticket.status === "sent" || ticket.status === "failed";
  const receipt = ticket.transactionId != null ? movements.find((m) => m.id === ticket.transactionId) ?? null : null;
  const locked = view !== "pedir" && ticket.status !== "draft";

  return (
    <div className="flex flex-col gap-5 px-[var(--sb-px)] py-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="m-0 font-sb-display text-[1.75rem] font-bold tracking-[-0.02em] text-sb-fg">{t("pagos.title")}</h1>
        <Seg
          aria-label={t("pagos.kind")}
          value={view}
          disabled={locked}
          onChange={setMode}
          options={[{ id: "enviar", label: t("pagos.tabEnviar") }, { id: "pedir", label: t("pagos.tabPedir") }, { id: "mover", label: t("pagos.tabMover") }]}
        />
      </header>

      <div className="grid items-start gap-x-6 gap-y-5 min-[800px]:grid-cols-[minmax(0,1fr)_16.5rem] min-[1100px]:grid-cols-[minmax(0,1fr)_22rem] min-[1600px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_24rem]">
        {view === "pedir" && (
          <PedirFlow
            uuid={uuid}
            accounts={requestAccounts}
            mainId={main?.id ?? null}
            initialReceiveId={intParam(sp, "a")}
            offline={offline}
            recents={recents}
            split={splitView}
            onSplitChange={setSplit}
            initialAmount={ticket.amount}
            initialConcept={ticket.concept}
            onBandeja={() => router.push(`${BASE}#sb-bandeja`)}
            onDone={() => router.push(BASE)}
          />
        )}

        {view !== "pedir" && ticket.status !== "sent" && (
          <fieldset disabled={locked} className="contents">
            {ticket.mode === "enviar"
              ? <EnviarForm ticket={ticket} dispatch={dispatch} accounts={accounts} recents={recents} />
              : <MoverForm ticket={ticket} dispatch={dispatch} accounts={accounts} />}
          </fieldset>
        )}

        {view === "pedir" ? null : done ? (
          <div className={ticket.status === "sent" ? "mx-auto w-full max-w-[30rem] min-[800px]:col-span-full" : CELL_TICKET}>
          <PayResult
            ticket={ticket}
            accounts={accounts}
            canSeeReceipt={receipt != null}
            onSeeReceipt={() => receipt && setOpen(receipt)}
            onAgain={() => dispatch({ type: "again" })}
            onDone={() => router.push(BASE)}
            onRetry={retry}
            onCloseUnsent={() => dispatch({ type: "edit" })}
            onSeeMovements={() => router.push(`${BASE}/transacciones`)}
          />
          </div>
        ) : (
          <TicketCard ticket={ticket} accounts={accounts} blockers={blockers} pending={pending} limitLeft={ticket.fromId != null ? limits.get(ticket.fromId) ?? null : null} onConfirm={confirm} />
        )}
      </div>

      {open && <TxDetail movement={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

export default function PagosPage() {
  return (
    <React.Suspense fallback={null}>
      <Pagos />
    </React.Suspense>
  );
}
