"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { StarBankRecipient } from "@boffmedia/shared";
import { cn } from "@/lib/utils";
import { useApiError } from "@/hooks/useApiError";
import { Button, ContactAvatar, Ico, Input, toast } from "../ui";
import { useFavoriteMutation, useFavorites, useNearbyRecipients, useOnlineRecipients, useRecipients } from "../../_hooks/queries";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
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

/** Star toggle: marks a player as a favorite. Disabled while the change is in flight or the picker is. */
function FavStar({ name, on, pending, disabled, onToggle }: { name: string; on: boolean; pending: boolean; disabled?: boolean; onToggle: () => void }) {
  const t = useTranslations("starbank");
  return (
    <button type="button" aria-pressed={on} disabled={pending || disabled} onClick={onToggle}
      aria-label={t("pagos.favLabel", { name })}
      className={cn("grid size-9 shrink-0 place-items-center rounded-sb-md transition-colors hover:bg-sb-surface-2 disabled:opacity-50", on ? "text-sb-goldt" : "text-sb-fg-muted")}>
      <Ico name="star" size={18} className={on ? "fill-current" : undefined} />
    </button>
  );
}

/** One player of a group: the pick button plus the star. */
function PlayerRow({ r, sub, disabled, fav, onPick }: {
  r: StarBankRecipient;
  sub: React.ReactNode;
  disabled?: boolean;
  fav: { on: boolean; pending: boolean; toggle: () => void };
  onPick: () => void;
}) {
  return (
    <li className="flex items-center border-b border-sb-border pr-2 last:border-b-0 hover:bg-sb-surface-2">
      <button type="button" disabled={disabled} onClick={onPick} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left">
        <ContactAvatar name={r.name} type="MAIN" size={36} />
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[0.875rem] text-sb-fg">{r.name}</b>
          <span className="block text-[0.75rem] text-sb-fg-muted">{sub}</span>
        </span>
      </button>
      <FavStar name={r.name} on={fav.on} pending={fav.pending} disabled={disabled} onToggle={fav.toggle} />
    </li>
  );
}

/** One titled list of players; with no rows it shows `empty` instead (a sentence, not a blank box). */
function Group({ label, empty, children }: { label: string; empty?: string; children?: React.ReactNode }) {
  const id = React.useId();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1.5">
      <h3 id={id} className="m-0 font-sb text-[0.75rem] font-semibold text-sb-fg-muted">{label}</h3>
      {empty
        ? <p className="m-0 text-[0.78125rem] text-sb-fg-muted">{empty}</p>
        : <ul className="m-0 flex max-h-72 list-none flex-col overflow-auto rounded-sb-md border border-sb-border p-0">{children}</ul>}
    </section>
  );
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
  const typing = q.trim().length >= 2;
  // The presence lists only poll while they are on screen: nobody picked, nothing typed.
  const browsing = !value && !typing && !disabled;
  const uuid = useRotomUuid();
  const favorites = useFavorites(uuid);
  const favMutation = useFavoriteMutation(uuid);
  const online = useOnlineRecipients(uuid, browsing);
  const apiError = useApiError();
  const nearby = useNearbyRecipients(browsing);
  const favIds = React.useMemo(() => new Set((favorites.data ?? []).map((f) => f.accountId)), [favorites.data]);
  const favOf = (accountId: number) => ({
    on: favIds.has(accountId),
    pending: favMutation.isPending,
    toggle: () => favMutation.mutate(
      { accountId, on: !favIds.has(accountId) },
      { onError: (e) => toast(apiError(e, t("pagos.favFailed"))) },
    ),
  });
  const pickRecipient = (r: StarBankRecipient) => { setInfo(r); onPick({ name: r.name, accountId: r.accountId }); };
  const results = data ?? [];
  // Each player shows once: in game "Cerca de ti" already lists the players next to you, and an
  // online favourite sits in "Conectados ahora" (its star still on), so Favoritos keeps the rest.
  const nearIds = new Set(nearby.items.map((n) => n.recipient.accountId));
  const onlineItems = (online.data ?? []).filter((r) => !nearIds.has(r.accountId));
  const listedIds = new Set([...nearIds, ...onlineItems.map((r) => r.accountId)]);
  const favItems = (favorites.data ?? []).filter((r) => !listedIds.has(r.accountId));

  // A recipient set from outside (a recent, "Repetir pago") carries no presence data.
  const shownInfo = value && info && info.accountId === value.accountId ? info : null;

  if (value) {
    return (
      <div>
        <span className="mb-1.5 block text-[0.75rem] font-semibold text-sb-fg-muted">{label ?? t("pagos.whoLabel")}</span>
        <div className="flex items-center gap-3 rounded-sb-md border border-sb-border bg-sb-surface-2 p-3">
          <ContactAvatar name={value.name} type="MAIN" size={40} />
          <div className="min-w-0 flex-1">
            <b className="block truncate text-[0.9375rem] text-sb-fg">{value.name}</b>
            <span className="block text-[0.78125rem] text-sb-fg-muted">
              {shownInfo && <><PresenceDot online={shownInfo.online} />{presence(shownInfo)} · </>}
              {t("pagos.landsMain")}
            </span>
          </div>
          {/* Only a player the search gave out is known to be a MAIN account; a recent may be a secondary one. */}
          {(shownInfo || favOf(value.accountId).on) && (
            <FavStar name={value.name} on={favOf(value.accountId).on} pending={favMutation.isPending} disabled={disabled} onToggle={favOf(value.accountId).toggle} />
          )}
          <Button size="sm" variant="ghost" disabled={disabled} onClick={() => { setInfo(null); setQ(""); onClear(); }}>{t("pagos.change")}</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <label htmlFor="sb-who" className="block text-[0.75rem] font-semibold text-sb-fg-muted">{label ?? t("pagos.whoLabel")}</label>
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

      {/* «Cerca de ti» is always there: outside the game it says where it works; in game, an empty
          answer says nobody is within the mod's radius (NearbyPlayers.RADIUS, 32 blocks). */}
      {!typing && nearby.inGame === false && <Group label={t("pagos.nearTitle")} empty={t("pagos.nearOutside")} />}
      {!typing && nearby.inGame && nearby.loaded && nearby.items.length === 0 && <Group label={t("pagos.nearTitle")} empty={t("pagos.nearEmpty")} />}
      {!typing && nearby.items.length > 0 && (
        <Group label={t("pagos.nearTitle")}>
          {nearby.items.map(({ recipient: r, distance }) => (
            <PlayerRow key={r.accountId} r={r} disabled={disabled} fav={favOf(r.accountId)} onPick={() => pickRecipient(r)}
              sub={<>{r.online && <PresenceDot online />}{t("pagos.nearLine", { n: distance })}{r.online ? ` · ${t("pagos.nearOnline")}` : ""}</>} />
          ))}
        </Group>
      )}

      {!typing && online.isSuccess && (
        <Group label={t("pagos.onlineTitle")} empty={onlineItems.length === 0 ? t("pagos.onlineEmpty") : undefined}>
          {onlineItems.map((r) => (
            <PlayerRow key={r.accountId} r={r} disabled={disabled} fav={favOf(r.accountId)} onPick={() => pickRecipient(r)}
              sub={<><PresenceDot online />{t("pagos.online")}</>} />
          ))}
        </Group>
      )}

      {!typing && favorites.isSuccess && (favorites.data ?? []).length === 0 && (
        <Group label={t("pagos.favTitle")} empty={t("pagos.favHint")} />
      )}

      {!typing && favItems.length > 0 && (
        <Group label={t("pagos.favTitle")}>
          {favItems.map((r) => (
            <PlayerRow key={r.accountId} r={r} disabled={disabled} fav={favOf(r.accountId)} onPick={() => pickRecipient(r)}
              sub={<><PresenceDot online={r.online} />{presence(r)}</>} />
          ))}
        </Group>
      )}

      {!typing && <p className="m-0 text-[0.78125rem] text-sb-fg-muted">{t("pagos.searchHint")}</p>}
      {typing && (
        <div role="group" aria-label={t("pagos.searchLabel")} className="flex flex-col rounded-sb-md border border-sb-border">
          {isError ? (
            <p role="alert" className="m-0 px-4 py-3 text-[0.8125rem] text-sb-neg">{t("pagos.searchFailed")}</p>
          ) : term.length < 2 || (isFetching && results.length === 0) ? (
            <p className="m-0 px-4 py-3 text-[0.8125rem] text-sb-fg-muted">{t("pagos.searching")}</p>
          ) : results.length === 0 ? (
            <p className="m-0 px-4 py-3 text-[0.8125rem] text-sb-fg-muted">{t("pagos.noResults")}</p>
          ) : (
            <ul className="m-0 flex max-h-72 list-none flex-col overflow-auto p-0">
              {results.map((r) => (
                <PlayerRow key={r.accountId} r={r} disabled={disabled} fav={favOf(r.accountId)} onPick={() => pickRecipient(r)}
                  sub={<><PresenceDot online={r.online} />{presence(r)}</>} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
