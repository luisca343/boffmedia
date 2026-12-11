"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { StarBankRecipient } from "@boffmedia/shared";
import { cn } from "@/lib/utils";
import { Button, ContactAvatar, Ico, Input } from "../ui";
import { useRecipients } from "../../_hooks/queries";
import { fmtAgo } from "../../_utils/format";
import type { Recent } from "../../_utils/movements";
import type { TicketRecipient } from "../../_utils/ticket";

/** "Conectado ahora", or when they were last on: the payment lands on their main account either way. */
function usePresence() {
  const t = useTranslations("starbank");
  const locale = useLocale();
  return React.useCallback(
    (r: Pick<StarBankRecipient, "online" | "lastSeen">) =>
      r.online
        ? t("pagos.online")
        : r.lastSeen
          ? t("pagos.offlineAgo", { when: fmtAgo(new Date(r.lastSeen), Date.now(), locale) })
          : t("pagos.offline"),
    [t, locale],
  );
}

function PresenceDot({ online }: { online: boolean }) {
  return <span aria-hidden="true" className={cn("mr-1.5 inline-block size-2 rounded-full align-middle", online ? "bg-sb-pos-2" : "bg-sb-border-strong")} />;
}

/**
 * Who gets the money. Search by Minecraft name (2+ letters), or pick one of the last four
 * players already paid. The picked player stays as a card with "Cambiar".
 */
export function RecipientPicker({ value, onPick, onClear, recents, disabled, label }: {
  value: TicketRecipient | null;
  onPick: (r: TicketRecipient) => void;
  onClear: () => void;
  recents: readonly Recent[];
  disabled?: boolean;
  /** Overrides the "¿A quién le envías?" label (Pedir and Dividir ask something else). */
  label?: string;
}) {
  const t = useTranslations("starbank");
  const presence = usePresence();
  const [q, setQ] = React.useState("");
  const [info, setInfo] = React.useState<StarBankRecipient | null>(null);
  const { data, isFetching, isError, term } = useRecipients(q);
  const results = data ?? [];
  const typing = q.trim().length >= 2;

  // A recipient set from outside (a recent, "Repetir pago") carries no presence data.
  const shownInfo = value && info && info.accountId === value.accountId ? info : null;

  if (value) {
    return (
      <div>
        <span className="mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{label ?? t("pagos.whoLabel")}</span>
        <div className="flex items-center gap-3 rounded-sb-md border border-sb-border bg-sb-surface-2 p-3">
          <ContactAvatar name={value.name} type="MAIN" size={40} />
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[0.9375rem] text-sb-fg">{value.name}</b>
            <span className="block text-[0.78125rem] text-sb-fg-muted">
              {shownInfo && <><PresenceDot online={shownInfo.online} />{presence(shownInfo)} · </>}
              {t("pagos.landsMain")}
            </span>
          </div>
          <Button size="sm" variant="ghost" disabled={disabled} onClick={() => { setInfo(null); setQ(""); onClear(); }}>{t("pagos.change")}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor="sb-who" className="block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{label ?? t("pagos.whoLabel")}</label>
      <div className="relative">
        <Ico name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sb-fg-muted" />
        <Input id="sb-who" type="search" className="pl-9" autoComplete="off" disabled={disabled} aria-label={t("pagos.searchLabel")} placeholder={t("pagos.searchPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {recents.length > 0 && !typing && (
        <div role="group" aria-label={t("pagos.recents")} className="flex flex-wrap items-center gap-2">
          <span className="text-[0.75rem] text-sb-fg-muted">{t("pagos.recents")}</span>
          {recents.map((r) => (
            <button key={r.accountId} type="button" disabled={disabled} onClick={() => { setInfo(null); onPick({ name: r.name, accountId: r.accountId }); }}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-sb-border-strong bg-sb-surface py-0.5 pl-1 pr-3 text-[0.8125rem] font-semibold text-sb-fg transition-colors hover:bg-sb-surface-2">
              <ContactAvatar name={r.name} type="MAIN" size={28} />
              {r.name}
            </button>
          ))}
        </div>
      )}

      {!typing && <p className="m-0 text-[0.78125rem] text-sb-fg-muted">{t("pagos.searchHint")}</p>}
      {typing && (
        <div role="listbox" aria-label={t("pagos.searchLabel")} className="flex max-h-72 flex-col overflow-auto rounded-sb-md border border-sb-border">
          {isError ? (
            <p role="alert" className="m-0 px-4 py-3 text-[0.8125rem] text-sb-neg">{t("pagos.searchFailed")}</p>
          ) : term.length < 2 || (isFetching && results.length === 0) ? (
            <p className="m-0 px-4 py-3 text-[0.8125rem] text-sb-fg-muted">{t("pagos.searching")}</p>
          ) : results.length === 0 ? (
            <p className="m-0 px-4 py-3 text-[0.8125rem] text-sb-fg-muted">{t("pagos.noResults")}</p>
          ) : (
            results.map((r) => (
              <button key={r.accountId} type="button" role="option" aria-selected={false} disabled={disabled}
                onClick={() => { setInfo(r); onPick({ name: r.name, accountId: r.accountId }); }}
                className="flex items-center gap-3 border-b border-sb-border px-3 py-2.5 text-left transition-colors last:border-b-0 hover:bg-sb-surface-2">
                <ContactAvatar name={r.name} type="MAIN" size={36} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[0.875rem] text-sb-fg">{r.name}</b>
                  <span className="block text-[0.75rem] text-sb-fg-muted"><PresenceDot online={r.online} />{presence(r)}</span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
