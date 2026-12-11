"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { useApiError } from "@/hooks/useApiError";
import { Button, Card, Chip, ContactAvatar, Ico, Money, Skeleton, toast, useMoney } from "../ui";
import { LimitPills } from "./LimitPills";
import { useAccountMembers, useMemberLimitMutation, useRemoveMemberMutation } from "../../_hooks/queries";
import { pendingInvites, sortMembers } from "../../_utils/shared";
import type { SBMember } from "../../_types";

/**
 * Who uses a shared account: each member with what they may do, and today's spending against
 * their limit. Only the Titular sees «Invitar», «Cambiar límite» and «Quitar»; a Miembro just
 * reads the list. Every button is disabled while a change is in flight.
 */
export function MembersPanel({ uuid, account, titular, onInvite }: {
  uuid: string;
  account: StarBankAccount;
  titular: boolean;
  onInvite: () => void;
}) {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const { money } = useMoney();
  const members = useAccountMembers(account.id);
  const setLimit = useMemberLimitMutation(uuid);
  const remove = useRemoveMemberMutation(uuid);
  const [editing, setEditing] = React.useState<number | null>(null);
  const [draft, setDraft] = React.useState<number | null>(0);
  const [removing, setRemoving] = React.useState<number | null>(null);
  const busy = setLimit.isPending || remove.isPending;

  const list = React.useMemo(() => sortMembers(members.data?.members ?? []), [members.data]);
  const invites = React.useMemo(() => pendingInvites(members.data?.invites ?? []), [members.data]);

  function rule(m: SBMember): string {
    if (m.role === "TITULAR") return t("cuenta.ruleTitular");
    if (m.dailyLimit === null) return t("cuenta.ruleUnlimited");
    return t("cuenta.ruleLimit", { limit: money(m.dailyLimit) });
  }

  function saveLimit(m: SBMember) {
    if (busy) return;
    setLimit.mutate(
      { accountId: account.id, memberAccountId: m.memberAccountId, dailyLimit: draft },
      {
        onSuccess: () => { toast(t("cuenta.limitSaved", { name: m.name })); setEditing(null); },
        onError: (e) => toast.error(apiError(e, t("cuenta.limitFailed"))),
      },
    );
  }

  function drop(m: SBMember) {
    if (busy) return;
    remove.mutate(
      { accountId: account.id, memberAccountId: m.memberAccountId },
      {
        onSuccess: () => { toast(t("cuenta.removed", { name: m.name, account: account.name })); setRemoving(null); },
        onError: (e) => toast.error(apiError(e, t("cuenta.removeFailed"))),
      },
    );
  }

  return (
    <Card aria-label={t("cuenta.members")}>
      <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
        <h2 className="m-0 font-sb-display text-[1rem] font-bold text-sb-fg">{t("cuenta.members")}</h2>
        {titular && <Button size="sm" variant="ghost" disabled={busy} onClick={onInvite}><Ico name="plus" size={14} /> {t("cuenta.invite")}</Button>}
      </div>

      {members.isLoading ? (
        <div className="flex flex-col gap-2 px-4 pb-4" aria-busy="true" aria-label={t("estados.loading")}><Skeleton className="h-12" /><Skeleton className="h-12" /></div>
      ) : members.isError ? (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-2 border-t border-sb-border px-4 py-4 text-[0.8125rem] text-sb-fg-muted">
          {t("cuenta.membersFailed")}
          <Button size="sm" variant="ghost" loading={members.isFetching} onClick={() => void members.refetch()}>{t("common.retry")}</Button>
        </p>
      ) : (
        <ul className="m-0 list-none p-0">
          {list.map((m) => {
            const isEditing = editing === m.memberAccountId;
            const isRemoving = removing === m.memberAccountId;
            const canEdit = titular && m.role === "MIEMBRO";
            const limit = m.dailyLimit;
            return (
              <li key={m.memberAccountId} className="flex flex-col gap-2.5 border-t border-sb-border px-4 py-3">
                <div className="flex items-center gap-3">
                  <ContactAvatar name={m.name} type="MAIN" size={36} />
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[0.875rem] text-sb-fg">{m.name}{m.isYou && <span className="font-normal text-sb-fg-muted"> · {t("cuenta.you")}</span>}</b>
                    <span className="block truncate text-[0.78125rem] text-sb-fg-muted">{rule(m)}</span>
                  </div>
                  <Chip variant={m.role === "TITULAR" ? "accent" : "neutral"}>{m.role === "TITULAR" ? t("cuenta.roleTitular") : t("cuenta.roleMiembro")}</Chip>
                </div>
                {m.role === "MIEMBRO" && limit === null && (
                  <span className="ml-12 block text-[0.75rem] text-sb-fg-muted">{t("cuenta.spentTodayUnlimited", { spent: money(m.spentToday) })}</span>
                )}
                {m.role === "MIEMBRO" && limit !== null && limit > 0 && (
                  <div className="ml-12">
                    <div role="progressbar" aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(m.spentToday, limit)} aria-label={t("cuenta.spentToday", { spent: money(m.spentToday), limit: money(limit) })} className="h-1.5 overflow-hidden rounded-full bg-sb-surface-3">
                      <div className="h-full rounded-full bg-sb-cob" style={{ width: `${Math.min(100, (m.spentToday / limit) * 100)}%` }} />
                    </div>
                    <span className="mt-1 block text-[0.75rem] text-sb-fg-muted">{t("cuenta.spentToday", { spent: money(m.spentToday), limit: money(limit) })}</span>
                  </div>
                )}
                {canEdit && !isEditing && !isRemoving && (
                  <div className="ml-12 flex flex-wrap gap-2">
                    <Button size="sm" variant="neutral" disabled={busy} onClick={() => { setEditing(m.memberAccountId); setRemoving(null); setDraft(m.dailyLimit); }}>{t("cuenta.changeLimit")}</Button>
                    <Button size="sm" variant="ghost" disabled={busy} aria-label={t("cuenta.removeAria", { name: m.name })} onClick={() => { setRemoving(m.memberAccountId); setEditing(null); }}><Ico name="x" size={14} /> {t("cuenta.remove")}</Button>
                  </div>
                )}
                {isEditing && (
                  <div className="ml-12 flex flex-col gap-2.5 rounded-sb-sm bg-sb-surface-2 p-3">
                    <LimitPills value={draft} onChange={setDraft} ariaLabel={t("cuenta.limitAria", { name: m.name })} />
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="gold" loading={setLimit.isPending} disabled={busy || draft === m.dailyLimit} onClick={() => saveLimit(m)}>{setLimit.isPending ? t("cuenta.saving") : t("cuenta.saveLimit")}</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => setEditing(null)}>{t("common.cancel")}</Button>
                    </div>
                  </div>
                )}
                {isRemoving && (
                  <div className="ml-12 flex flex-col gap-2.5 rounded-sb-sm bg-sb-surface-2 p-3">
                    <span className="text-[0.8125rem] text-sb-fg-2"><b className="text-sb-fg">{t("cuenta.removeTitle", { name: m.name })}</b> {t("cuenta.removeBody")}</span>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="bad" loading={remove.isPending} disabled={busy} onClick={() => drop(m)}>{remove.isPending ? t("cuenta.removing") : t("cuenta.removeConfirm")}</Button>
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => setRemoving(null)}>{t("bandeja.notNow")}</Button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
          {invites.map((i) => (
            <li key={`inv-${i.id}`} className="flex items-center gap-3 border-t border-sb-border px-4 py-3">
              <ContactAvatar name={i.inviteeName} type="MAIN" size={36} />
              <div className="min-w-0 flex-1">
                <b className="block truncate text-[0.875rem] text-sb-fg">{i.inviteeName}</b>
                <span className="block truncate text-[0.78125rem] text-sb-fg-muted">
                  {t("cuenta.notAccepted")} · {i.dailyLimit === null ? t("cuenta.ruleUnlimited") : t("cuenta.ruleLimit", { limit: money(i.dailyLimit) })}
                </span>
              </div>
              <Chip variant="warn">{t("cuenta.pending")}</Chip>
            </li>
          ))}
        </ul>
      )}
      {titular && !members.isLoading && !members.isError && list.length <= 1 && invites.length === 0 && (
        <p className="m-0 border-t border-sb-border px-4 py-3 text-[0.8125rem] text-sb-fg-muted">{t("cuenta.membersSolo")}</p>
      )}
    </Card>
  );
}
