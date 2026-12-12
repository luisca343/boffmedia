"use client";

import { useTranslations } from "next-intl";
import { Button, IconButton } from "./Button";
import { Icon } from "./Icon";
import { Overlay, MODAL_PANEL } from "./Overlay";

export type ConfirmKind = "purge" | "folder" | "tag";

// Destructive confirmation on the shared Overlay. It names what is about to go and says it
// cannot be undone (copy under `notas.confirm.<kind>*`). Focus starts on Cancelar, the safe
// choice. `busy` keeps the dialog open and disables both buttons while the call runs.
export function ConfirmDialog({
  kind,
  name,
  busy = false,
  onConfirm,
  onClose,
}: {
  kind: ConfirmKind;
  /** The note title or folder name, shown in the body. */
  name: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const title = t(`confirm.${kind}Title`);
  return (
    <Overlay onClose={onClose} label={title} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[520px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {title}
          </h2>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">
          <p className="m-0 text-[14px] text-nt-ink2">{t(`confirm.${kind}Body`, { name })}</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="neutral" autoFocus onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant="bad" onClick={onConfirm} loading={busy}>
            {t(`confirm.${kind}Action`)}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
