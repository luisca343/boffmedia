"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import type { StarBankAccount } from "@boffmedia/shared";
import { Button, Ico, Input, Label, Sheet, toast } from "../ui";
import { useApiError } from "@/hooks/useApiError";
import { apiErrorCodeFrom } from "@/services/http/core";
import { useCreateAccountMutation, useUpdateAccountMutation } from "../../_hooks/queries";
import { accountImageUrl } from "../../_utils/account";

const NAME_MAX = 32;
const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED = ["image/jpeg", "image/jpg", "image/png", "image/gif", "image/webp"];

/**
 * Create a secondary account, or edit one (name and picture). The picture is checked here
 * (type and 5 MB) before it is uploaded, and a duplicate name comes back from the server as
 * BANK_ACCOUNT_NAME_TAKEN.
 */
export function AccountSheet({ uuid, account, onClose, onDone }: {
  uuid: string;
  /** Present = edit this secondary account; absent = create one. */
  account?: StarBankAccount;
  onClose: () => void;
  onDone?: (account: StarBankAccount) => void;
}) {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const create = useCreateAccountMutation(uuid);
  const update = useUpdateAccountMutation(uuid);
  const editing = Boolean(account);
  const [name, setName] = React.useState(account?.name ?? "");
  const [image, setImage] = React.useState<File | null>(null);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [imgError, setImgError] = React.useState("");
  const [error, setError] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const pending = create.isPending || update.isPending;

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
      create.mutate(
        { data: { name: trimmed, uuid }, images: image ? { image } : undefined },
        { onSuccess: (res) => { toast(t("cuenta.created", { name: trimmed })); onDone?.(res as StarBankAccount); onClose(); }, onError: fail },
      );
    }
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

        {!editing && <p className="m-0 text-[0.8125rem] text-sb-fg-muted">{t("cuenta.startNote")}</p>}

        <div className="mt-auto flex gap-2 pt-2">
          <Button type="submit" variant="gold" size="lg" className="flex-1" loading={pending}>
            {pending ? t("cuenta.saving") : editing ? t("cuenta.save") : t("cuenta.create")}
          </Button>
          <Button type="button" variant="ghost" size="lg" disabled={pending} onClick={onClose}>{t("common.cancel")}</Button>
        </div>
      </form>
    </Sheet>
  );
}
