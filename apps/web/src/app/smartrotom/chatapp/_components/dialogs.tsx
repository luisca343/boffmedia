"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ReportMessageDto } from "@boffmedia/shared";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { useBlocks } from "../_hooks/useBlocks";

const REASONS = [ReportMessageDto.reason.SPAM, ReportMessageDto.reason.HARASSMENT, ReportMessageDto.reason.INAPPROPRIATE, ReportMessageDto.reason.IMPERSONATION] as const;

/**
 * The modal shell (`.dlg-scrim` > `.dlg`): it renders inside `.ca`, so the root must mount it. Escape
 * and «Cancelar» close it, focus lands on the dialog and goes back to the control that opened it.
 */
function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close.current();
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      if (opener && opener.isConnected && opener !== document.body) opener.focus?.();
    };
  }, []);

  return (
    <div className="dlg-scrim">
      <div ref={ref} className="dlg" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <h3>{title}</h3>
        {children}
      </div>
    </div>
  );
}

/** «¿Bloquear a <nombre>?»: no writing to me, no group adds, no notice. It does not hide anything in shared groups. */
export function BlockDialog({ uuid, name, onClose, onFlash }: { uuid: string; name: string; onClose: () => void; onFlash: (text: string) => void }) {
  const t = useTranslations("chatapp");
  const { block, pending } = useBlocks(onFlash);
  return (
    <Dialog title={t("block.title", { name })} onClose={onClose}>
      <p>{t("block.body")}</p>
      <div className="acts">
        <button type="button" className="btn" onClick={onClose}>
          {t("common.cancel")}
        </button>
        <button
          type="button"
          className="btn bad"
          disabled={pending}
          onClick={() => void block(uuid, name).then((ok) => ok && onClose())}
        >
          {t("block.confirm")}
        </button>
      </div>
    </Dialog>
  );
}

/** «Denunciar a <nombre>»: one reason out of four, then the reported message goes to moderation. */
export function ReportDialog({ messageId, name, onClose, onFlash }: { messageId: number; name: string; onClose: () => void; onFlash: (text: string) => void }) {
  const t = useTranslations("chatapp");
  const [reason, setReason] = useState<ReportMessageDto.reason | null>(null);
  const send = useMutation({
    mutationFn: (r: ReportMessageDto.reason) => ChatAppService.reportMessage(messageId, { reason: r }),
    onSuccess: () => {
      onFlash(t("report.sent"));
      onClose();
    },
    onError: () => onFlash(t("report.failed")),
  });

  return (
    <Dialog title={t("report.title", { name })} onClose={onClose}>
      <p>{t("report.body", { name })}</p>
      <div className="opts" role="radiogroup" aria-label={t("report.reasonLabel")}>
        {REASONS.map((r) => (
          <button key={r} type="button" className="pick" role="radio" aria-checked={reason === r} style={{ minHeight: 44 }} onClick={() => setReason(r)}>
            <span className="tx">
              <b style={{ fontWeight: 500 }}>{t(`report.reason.${r}`)}</b>
            </span>
          </button>
        ))}
      </div>
      <div className="acts">
        <button type="button" className="btn" onClick={onClose}>
          {t("common.cancel")}
        </button>
        <button type="button" className="btn pri" disabled={reason == null || send.isPending} onClick={() => reason && send.mutate(reason)}>
          {t("report.confirm")}
        </button>
      </div>
    </Dialog>
  );
}
