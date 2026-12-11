"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { AccountAvatar, Button, Card, Chip, Ico, Money, Sparkline, toast, useMoney } from "../ui";
import { MembersPanel } from "./MembersPanel";
import { useAccountMembers, useMovements } from "../../_hooks/queries";
import { actorsOf, filterByActor, isMiembro, isSharedAccount, limitLeft, shareOf } from "../../_utils/shared";
import { TxRow } from "../TxRow";
import { Pill } from "../movimientos/FilterBar";
import { fmtDate } from "../../_utils/format";
import type { Movement } from "../../_types";

const BASE = "/smartrotom/starbank";

/**
 * One account: balance, a 30-day sparkline, what the account is for, and its last
 * movements. The main account shows the name others pay it by; a secondary one offers
 * moving money in and out of it, editing it and archiving it. A secondary account also lists
 * who uses it: the Titular invites, sets limits and archives; a Miembro of a shared account
 * can put money in and pay up to their daily limit, and sees none of the management buttons.
 */
export function AccountDetail({ uuid, accounts, account, series, rows, onOpen, onEdit, onArchive, onInvite }: {
  uuid: string;
  /** The player's accounts, to read each history row from their side. */
  accounts: readonly StarBankAccount[];
  account: StarBankAccount;
  /** Balance at the end of each of the last days, oldest first. */
  series: readonly number[];
  /** Latest movements of this account, newest first. */
  rows: readonly Movement[];
  onOpen: (m: Movement) => void;
  onEdit: () => void;
  onArchive: () => void;
  onInvite: () => void;
}) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const { money } = useMoney();
  const main = account.type === "MAIN";
  const member = isMiembro(account);
  const shared = isSharedAccount(account);
  const share = shareOf(account);
  const members = useAccountMembers(member ? account.id : null);
  const me = members.data?.members.find((m) => m.isYou);
  const left = me ? limitLeft(me) : null;
  // «Hecho por»: client-side over the loaded rows; the pick belongs to one account, so switching account resets it.
  const [pick, setPick] = React.useState<{ accountId: number; who: string } | null>(null);
  const who = pick?.accountId === account.id ? pick.who : null;
  // The filter runs over this account's whole history (account scope), not the 6 preview rows.
  const history = useMovements(uuid, accounts, { scope: { account: account.id }, enabled: shared });
  const full = shared && history.movements.length > 0 ? history.movements : rows;
  const actors = React.useMemo(() => (shared ? actorsOf(full) : []), [shared, full]);
  const shown = React.useMemo(() => (who === null ? [...rows] : filterByActor(full, who).slice(0, 20)), [rows, full, who]);

  async function copyHandle() {
    try {
      await navigator.clipboard.writeText(account.name);
      toast(t("cuenta.handleCopied"));
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card aria-label={t("cuenta.chosen")} className="gap-4 p-5">
        <div className="flex items-center gap-3.5">
          <span className="inline-flex size-14 overflow-hidden rounded-xl"><AccountAvatar account={account} size={56} square /></span>
          <div className="min-w-0">
            <h2 className="m-0 truncate font-sb-display text-[1.25rem] font-bold text-sb-fg">{account.name}</h2>
            <span className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-sb-fg-muted">
              {main ? t("cuenta.main") : t("cuenta.secondary")}
              {shared && <Chip variant="info"><Ico name="users" size={12} /> {t("cuenta.shared")}</Chip>}
              {shared && <Chip variant={member ? "neutral" : "accent"}>{member ? t("cuenta.roleMiembro") : t("cuenta.roleTitular")}</Chip>}
            </span>
          </div>
        </div>
        <Money value={account.balance} className="font-sb-display text-[2.5rem] font-extrabold leading-none tracking-[-0.04em] text-sb-fg" />
        {series.length > 1 && <div aria-hidden="true"><Sparkline data={[...series]} height={56} color="rgb(var(--sb-cob))" fillFrom="rgba(0,150,217,0.2)" fillTo="rgba(0,150,217,0)" /></div>}
        <p className="m-0 text-[0.84375rem] text-sb-fg-2">
          {main ? t("cuenta.noteMain") : member ? t("cuenta.noteMember", { owner: share.ownerName ?? "" }) : shared ? t("cuenta.noteShared") : t("cuenta.noteSecondary")}
        </p>
        {member && me && (
          <p className="m-0 text-[0.8125rem] font-semibold text-sb-fg">
            {left === null ? t("cuenta.limitUnlimitedToday") : t("cuenta.limitLeftToday", { amount: money(left) })}
          </p>
        )}
        {main && (
          <div>
            <span className="mb-1.5 block text-[0.75rem] font-semibold text-sb-fg-muted">{t("cuenta.handle")}</span>
            <div className="flex items-center justify-between gap-3 rounded-lg border border-sb-border bg-sb-surface-2 px-3 py-2">
              <span className="truncate font-sb-mono text-[0.875rem] font-semibold text-sb-fg">{account.name}</span>
              <Button size="sm" variant="ghost" onClick={copyHandle}><Ico name="copy" size={14} /> {t("common.copy")}</Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          {main ? (
            <>
              <Button variant="neutral" href={`${BASE}/enviar`}><Ico name="send" size={16} /> {t("cuenta.send")}</Button>
              <Button variant="neutral" href={`${BASE}/enviar?modo=pedir&a=${account.id}`}><Ico name="arrD" size={16} /> {t("cuenta.ask")}</Button>
            </>
          ) : member ? (
            <>
              <Button variant="neutral" href={`${BASE}/enviar?modo=mover&a=${account.id}`}><Ico name="plus" size={16} /> {t("cuenta.contribute")}</Button>
              <Button variant="neutral" href={`${BASE}/enviar?de=${account.id}`}><Ico name="send" size={16} /> {t("cuenta.payHere")}</Button>
            </>
          ) : (
            <>
              <Button variant="neutral" href={`${BASE}/enviar?modo=mover&a=${account.id}`}><Ico name="plus" size={16} /> {shared ? t("cuenta.contribute") : t("cuenta.addMoney")}</Button>
              {shared && <Button variant="neutral" href={`${BASE}/enviar?de=${account.id}`}><Ico name="send" size={16} /> {t("cuenta.payHere")}</Button>}
              <Button variant="neutral" href={`${BASE}/enviar?modo=mover&de=${account.id}`}><Ico name="arrows" size={16} /> {t("cuenta.takeMoney")}</Button>
              {/* A request lands only on an account the player is Titular of, so a Miembro never sees it. */}
              <Button variant="neutral" href={`${BASE}/enviar?modo=pedir&a=${account.id}`}><Ico name="arrD" size={16} /> {t("cuenta.ask")}</Button>
              <Button variant="ghost" onClick={onEdit}><Ico name="pencil" size={16} /> {t("cuenta.edit")}</Button>
              <Button variant="ghost" onClick={onArchive}><Ico name="archive" size={16} /> {t("cuenta.archive")}</Button>
            </>
          )}
        </div>
      </Card>

      {!main && <MembersPanel key={account.id} uuid={uuid} account={account} titular={!member} onInvite={onInvite} />}

      <Card>
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
          <h2 className="m-0 font-sb-display text-[1rem] font-bold text-sb-fg">{t("cuenta.lastMovements")}</h2>
          <Button size="sm" variant="ghost" href={`${BASE}/transacciones?cuenta=${account.id}&p=all`}>{t("cuenta.seeAll")}</Button>
        </div>
        {actors.length > 1 && (
          <div role="group" aria-label={t("cuenta.whoFilter")} className="flex flex-wrap items-center gap-2 px-4 pb-3">
            <Pill on={who === null} onClick={() => setPick(null)}>{t("cuenta.whoAll")}</Pill>
            {actors.map((name) => (
              <Pill key={name} on={who === name} onClick={() => setPick({ accountId: account.id, who: name })}>{name}</Pill>
            ))}
          </div>
        )}
        {shown.length > 0 ? (
          shown.map((m) => <TxRow key={m.id} movement={m} variant="compact" trailing={fmtDate(m.date, "short", locale)} onClick={onOpen} />)
        ) : (
          <p className="m-0 border-t border-sb-border px-5 py-5 text-[0.84375rem] text-sb-fg-muted">{who ? t("cuenta.whoNone", { name: who }) : t("cuenta.emptyMovements")}</p>
        )}
      </Card>
    </div>
  );
}
