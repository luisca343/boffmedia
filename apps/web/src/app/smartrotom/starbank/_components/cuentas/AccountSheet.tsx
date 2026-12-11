"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { Button, ContactAvatar, Ico, Input, Label, Seg, Sheet, toast } from "../ui";
import { RecipientPicker } from "../pagos/RecipientPicker";
import { LimitPills } from "./LimitPills";
import { useApiError } from "@/hooks/useApiError";
import { apiErrorCodeFrom } from "@/services/http/core";
import { useCreateAccountMutation, useInviteMutation, useUpdateAccountMutation } from "../../_hooks/queries";
import { accountImageUrl } from "../../_utils/account";
import { DEFAULT_DAILY_LIMIT } from "../../_utils/shared";
import type { TicketRecipient } from "../../_utils/ticket";

const NAME_MAX = 32;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];
const MAX_INVITEES = 8;

/**
 * Create a secondary account, or edit one (name and picture). The picture is checked here
 * (type and 5 MB) before it is uploaded, and a duplicate name comes back from the server as
 * BANK_ACCOUNT_NAME_TAKEN.
 *
 * «Quién la usa» (new accounts only): «Solo yo», or «Compartida» with the players to invite and
 * their daily limit. A shared account is created first and the invites follow one by one; if
 * some invite fails the account already exists, so the sheet says which players were not
 * invited and leaves the retry to the account's member list instead of hiding a half state.
 */
export function AccountSheet({ uuid, account, mainId, onClose, onDone }: {
  uuid: string;
  /** Present = edit this secondary account; absent = create one. */
  account?: StarBankAccount;
  /** The player's own main account: it cannot be invited to its own account. */
  mainId?: number | null;
  onClose: () => void;
  onDone?: (account: StarBankAccount) => void;
}) {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const create = useCreateAccountMutation(uuid);
  const update = useUpdateAccountMutation(uuid);
  const inviteMember = useInviteMutation(uuid);
  const editing = Boolean(account);
  const [shared, setShared] = React.useState(false);
  const [invitees, setInvitees] = React.useState<TicketRecipient[]>([]);
  const [limit, setLimit] = React.useState<number | null>(DEFAULT_DAILY_LIMIT);
  const [inviting, setInviting] = React.useState(false);
  const [partial, setPartial] = React.useState<{ account: StarBankAccount; failed: string[] } | null>(null);
  const [name, setName] = React.useState(account?.name ?? "");
  const [image, setImage] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [imgError, setImgError] = React.useState("");
  const [error, setError] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const pending = create.isPending || update.isPending || inviting;
  const needInvitee = !editing && shared && invitees.length === 0;

  React.useEffect(() => {
    if (!image) { setPreview(null); return; }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const shown = preview ?? (account ? accountImageUrl(account.type, account.name, account.image) : undefined);

  function pick(file: File | null) {
    if (!file) { setImage(null); setImgError(""); return; }
    if (!ACCEPTED.includes(file.type)) { setImgError(t("cuenta.imageBad")); return; }
    if (file.size > MAX_BYTES) { setImgError(t("cuenta.imageBig")); return; }
    setImgError("");
    setImage(file);
  }

  function fail(e: unknown) {
    setError(apiErrorCodeFrom(e) === "BANK_ACCOUNT_NAME_TAKEN" ? t("cuenta.nameTaken") : apiError(e, t("cuenta.failed")));
  }

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (pending) return;
    const trimmed = name.trim();
    if (!trimmed) { setError(t("cuenta.nameEmpty")); return; }
    setError("");
    if (account) {
      update.mutate(
        { id: account.id, name: trimmed !== account.name ? trimmed : undefined, image: image ?? undefined },
        { onSuccess: (res) => { toast(t("cuenta.saved")); onDone?.(res as StarBankAccount); onClose(); }, onError: fail },
      );
    } else {
      if (shared && invitees.length === 0) { setError(t("cuenta.shareNeedOne")); return; }
      create.mutate(
        { data: { name: trimmed, uuid }, images: image ? { image } : undefined },
        {
          onSuccess: (res) => {
            const made = res as StarBankAccount;
            if (shared) void inviteAll(made, trimmed);
            else { toast(t("cuenta.created", { name: trimmed })); onDone?.(made); onClose(); }
          },
          onError: fail,
        },
      );
    }
  }

  async function inviteAll(made: StarBankAccount, trimmed: string) {
    setInviting(true);
    const failed: string[] = [];
    for (const p of invitees) {
      try {
        await inviteMember.mutateAsync({ accountId: made.id, inviteeAccountId: p.accountId, dailyLimit: limit });
      } catch {
        failed.push(p.name);
      }
    }
    setInviting(false);
    if (failed.length === 0) {
      toast(t("cuenta.createdShared", { name: trimmed, count: invitees.length }));
      onDone?.(made);
      onClose();
    } else {
      setPartial({ account: made, failed });
    }
  }

  function pickInvitee(r: TicketRecipient) {
    if (r.accountId === mainId || invitees.some((p) => p.accountId === r.accountId) || invitees.length >= MAX_INVITEES) return;
    setInvitees((prev) => [...prev, r]);
  }

  if (partial) {
    return (
      <Sheet title={t("cuenta.partialTitle", { name: partial.account.name })} width={440} onClose={() => { onDone?.(partial.account); onClose(); }}>
        <div role="alert" className="flex items-start gap-2.5 rounded-sb-md border border-sb-border bg-sb-surface-2 p-3.5 text-[0.84375rem] text-sb-fg-2">
          <Ico name="alert" size={16} className="mt-0.5 shrink-0 text-sb-warn" />
          <span>{t("cuenta.partialBody", { names: partial.failed.join(", ") })}</span>
        </div>
        <div className="mt-auto pt-2">
          <Button variant="gold" size="lg" className="w-full" onClick={() => { onDone?.(partial.account); onClose(); }}>{t("cuenta.partialOpen")}</Button>
        </div>
      </Sheet>
    );
  }

  const title = editing ? t("cuenta.sheetEdit") : t("cuenta.sheetNew");
  return (
    <Sheet title={title} width={440} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-1 flex-col gap-5" noValidate>
        <div>
          <Label htmlFor="sb-an">{t("cuenta.nameLabel")}</Label>
          <Input
            id="sb-an"
            autoFocus
            maxLength={NAME_MAX}
            placeholder={t("cuenta.namePlaceholder")}
            value={name}
            aria-invalid={error ? true : undefined}
            aria-describedby="sb-an-hint"
            className={error ? "border-sb-neg" : undefined}
            onChange={(e) => { setName(e.target.value); if (error) setError(""); }}
          />
          {error && <p role="alert" className="m-0 mt-1.5 flex items-center gap-1.5 text-[0.78125rem] font-medium text-sb-neg"><Ico name="alert" size={13} /> {error}</p>}
          <p id="sb-an-hint" className="m-0 mt-1.5 text-[0.71875rem] text-sb-fg-muted">{t("cuenta.nameCount", { count: name.length })}</p>
        </div>

        <div>
          <span className="mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{t("cuenta.imageLabel")}</span>
          <div className="flex items-center gap-3">
            <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-sb-md border border-sb-border bg-sb-surface-3 text-sb-fg-muted">
              {shown ? <img src={shown} alt="" className="block size-full object-cover [image-rendering:pixelated]" /> : <Ico name="imagePlus" size={20} />}
            </span>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="neutral" onClick={() => inputRef.current?.click()}>
                <Ico name="imagePlus" size={16} /> {image || editing ? t("cuenta.imageChange") : t("cuenta.imagePick")}
              </Button>
              {image && <Button type="button" variant="ghost" onClick={() => pick(null)}>{t("cuenta.imageDrop")}</Button>}
            </div>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPTED.join(",")}
            className="hidden"
            onChange={(e) => { pick(e.target.files?.[0] ?? null); e.target.value = ""; }}
          />
          <p className="m-0 mt-1.5 text-[0.71875rem] text-sb-fg-muted">{t("cuenta.imageHint")}</p>
          {imgError && <p role="alert" className="m-0 mt-1 text-[0.78125rem] font-medium text-sb-neg">{imgError}</p>}
        </div>

        {!editing && (
          <div>
            <span className="mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{t("cuenta.who")}</span>
            <Seg
              aria-label={t("cuenta.who")}
              value={shared ? "shared" : "solo"}
              disabled={pending}
              onChange={(id) => { setShared(id === "shared"); setError(""); }}
              options={[{ id: "solo", label: t("cuenta.whoSolo") }, { id: "shared", label: t("cuenta.whoShared") }]}
            />
          </div>
        )}

        {!editing && shared && (
          <fieldset disabled={pending} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
            {invitees.length > 0 && (
              <div role="group" aria-label={t("cuenta.inviteesAria")} className="flex flex-wrap gap-2">
                {invitees.map((p) => (
                  <button key={p.accountId} type="button" aria-label={t("cuenta.inviteeDrop", { name: p.name })}
                    onClick={() => setInvitees((prev) => prev.filter((x) => x.accountId !== p.accountId))}
                    className="inline-flex h-9 items-center gap-2 rounded-full border border-sb-cob bg-sb-acc-soft py-0.5 pl-1 pr-3 text-[0.8125rem] font-semibold text-sb-fg">
                    <ContactAvatar name={p.name} type="MAIN" size={28} />
                    {p.name}
                    <Ico name="x" size={12} />
                  </button>
                ))}
              </div>
            )}
            <RecipientPicker key={invitees.length} label={t("cuenta.inviteTo")} value={null} recents={[]} onPick={pickInvitee} onClear={() => undefined} disabled={invitees.length >= MAX_INVITEES} />
            <div>
              <span className="mb-1.5 block text-[0.75rem] font-semibold uppercase tracking-[0.02em] text-sb-fg-muted">{t("cuenta.limitLabel")}</span>
              <LimitPills value={limit} onChange={setLimit} ariaLabel={t("cuenta.limitGroup")} />
            </div>
            <p className="m-0 flex items-start gap-2 text-[0.8125rem] text-sb-fg-muted"><Ico name="users" size={15} className="mt-0.5 shrink-0" /> {t("cuenta.shareNote")}</p>
          </fieldset>
        )}

        {!editing && !shared && <p className="m-0 text-[0.8125rem] text-sb-fg-muted">{t("cuenta.startNote")}</p>}

        <div className="mt-auto flex flex-col gap-2 pt-2">
          {needInvitee && <p className="m-0 text-[0.8125rem] text-sb-fg-muted">{t("cuenta.shareNeedOne")}</p>}
          <div className="flex gap-2">
          <Button type="submit" variant="gold" size="lg" className="flex-1" loading={pending} disabled={needInvitee}>
            {pending ? t("cuenta.saving") : editing ? t("cuenta.save") : shared ? t("cuenta.createShared") : t("cuenta.create")}
          </Button>
          <Button type="button" variant="ghost" size="lg" disabled={pending} onClick={onClose}>{t("common.cancel")}</Button>
          </div>
        </div>
      </form>
    </Sheet>
  );
}
