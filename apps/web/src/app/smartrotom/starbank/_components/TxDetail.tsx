"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Sheet, CategoryChip, Button, Ico, Label, Money, toast } from "./ui";
import { useApiError } from "@/hooks/useApiError";
import { Pill } from "./movimientos/FilterBar";
import { useReportMovementMutation, type MovementReportReason } from "../_hooks/queries";
import { MovementAvatar, useMovementText } from "./TxRow";
import { CATEGORIES } from "../_utils/categories";
import { fmtDate, fmtTime } from "../_utils/format";
import { canRepeat, repeatPaymentParams } from "../_utils/movements";
import { isMinecraft } from "@/services/mcef/mcefHelper";
import { sendChatMessage } from "@/services/mcef/mcefApi";
import type { Movement } from "../_types";

const BASE = "/smartrotom/starbank";
const KNOWN_TYPES = new Set(["TRANSFERENCIA", "COMPRA", "VENTA", "PREMIO", "DERROTA_ENTRENADOR", "DEPOSITO", "RETIRO", "MULTA", "TASA", "AJUSTE", "SUBASTA", "RECOMPENSA", "MERCADO", "VENTA_P2P"]);

const REPORT_REASONS: readonly MovementReportReason[] = ["not_recognized", "wrong_amount", "not_received", "other"];
const REPORT_TEXT_MAX = 400;

/**
 * «Reportar un problema»: files the movement with Teras staff (the moderation registry on the
 * server, which only accepts a party to the movement). After sending, the form gives way to the
 * confirmation; a failure keeps what the player typed.
 */
function ReportSection({ movement: m }: { movement: Movement }) {
  const t = useTranslations("starbank");
  const apiError = useApiError();
  const report = useReportMovementMutation();
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState<MovementReportReason>("not_recognized");
  const [text, setText] = React.useState("");
  const [sentId, setSentId] = React.useState<number | null>(null);
  const [error, setError] = React.useState("");

  if (sentId != null) {
    return (
      <div role="status" className="flex items-start gap-2.5 rounded-sb-md border border-sb-border bg-sb-surface-2 p-3.5 text-[0.84375rem] text-sb-fg-2">
        <Ico name="check" size={16} className="mt-0.5 shrink-0 text-sb-pos" />
        <span><b className="text-sb-fg">{t("recibo.reportSent", { id: `R-${String(sentId).padStart(4, "0")}` })}</b> {t("recibo.reportSentSub")}</span>
      </div>
    );
  }
  if (!open) {
    return (
      <div>
        <Button variant="ghost" onClick={() => setOpen(true)}><Ico name="flag" size={16} /> {t("recibo.report")}</Button>
      </div>
    );
  }

  function send(ev: React.FormEvent) {
    ev.preventDefault();
    if (report.isPending) return;
    setError("");
    report.mutate(
      { id: m.id, reason, detail: text.trim() || undefined },
      { onSuccess: (res) => setSentId(res.reportId), onError: (e) => setError(apiError(e, t("recibo.reportFailed"))) },
    );
  }

  return (
    <form onSubmit={send} className="flex flex-col gap-3 rounded-sb-md border border-sb-border bg-sb-surface-2 p-4">
      <b className="text-[0.9375rem] text-sb-fg">{t("recibo.reportTitle")}</b>
      <div role="group" aria-label={t("recibo.reportReasons")} className="flex flex-wrap gap-1.5">
        {REPORT_REASONS.map((r) => <Pill key={r} on={reason === r} onClick={() => setReason(r)}>{t(`recibo.reason.${r}`)}</Pill>)}
      </div>
      <div>
        <Label htmlFor="sb-rep">{t("recibo.reportTextLabel")}</Label>
        <textarea
          id="sb-rep"
          rows={3}
          maxLength={REPORT_TEXT_MAX}
          value={text}
          placeholder={t("recibo.reportTextPlaceholder")}
          onChange={(e) => setText(e.target.value)}
          className="block w-full resize-y rounded-lg border border-sb-border-strong bg-sb-surface-2 px-3 py-2 text-[0.875rem] text-sb-fg transition-[border-color,box-shadow] placeholder:text-sb-fg-muted focus:border-sb-acc focus-visible:shadow-[0_0_0_3px_var(--sb-acc-soft)]"
        />
        <p className="m-0 mt-1.5 text-[0.71875rem] text-sb-fg-muted">{t("recibo.reportHint", { ref: m.ref })}</p>
      </div>
      {error && <p role="alert" className="m-0 flex items-center gap-1.5 text-[0.78125rem] font-medium text-sb-neg"><Ico name="alert" size={13} /> {error}</p>}
      <div className="flex gap-2">
        <Button type="submit" variant="accent" loading={report.isPending}>{report.isPending ? t("recibo.reportSending") : t("recibo.reportSend")}</Button>
        <Button type="button" variant="ghost" disabled={report.isPending} onClick={() => setOpen(false)}>{t("common.cancel")}</Button>
      </div>
    </form>
  );
}

/** Where the canvas docks the receipt beside Movimientos instead of opening a sheet. */
const DOCK_QUERY = "(min-width: 1100px)";

/** True when the receipt docks as a panel (Movimientos, 1100 px and wider). Follows window resizes. */
export function useReceiptDock(): boolean {
  const [docked, setDocked] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia(DOCK_QUERY);
    const sync = () => setDocked(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return docked;
}

/**
 * The receipt docked at the right of Movimientos (canvas: from 1100 px). The list stays usable
 * beside it, so it is a labelled region, not a modal; Escape and the X close it, and focus moves
 * to it when a movement is opened.
 */
function ReceiptPanel({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const t = useTranslations("starbank");
  const ref = React.useRef<HTMLElement>(null);
  React.useEffect(() => { ref.current?.focus({ preventScroll: true }); }, []);
  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-label={title}
      onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
      className="sticky top-0 flex h-[calc(100dvh_-_var(--sr-nav-h,3rem))] w-[27.5rem] shrink-0 flex-col self-start overflow-y-auto rounded-l-[1.5rem] bg-sb-surface outline-none"
    >
      <div className="sticky top-0 z-[1] flex items-center gap-2.5 bg-sb-surface py-[1.125rem] pl-[1.375rem] pr-4">
        <h2 className="m-0 mr-auto font-sb-display text-[1.25rem] font-semibold tracking-[-0.01em] text-sb-fg">{title}</h2>
        <button type="button" onClick={onClose} aria-label={t("common.close")}
          className="grid size-10 place-items-center rounded-sb-md text-sb-fg-2 transition-colors hover:bg-sb-surface-2">
          <Ico name="x" size={16} />
        </button>
      </div>
      <div className="flex flex-1 flex-col gap-5 px-[1.375rem] pb-6 pt-1">{children}</div>
    </aside>
  );
}

/**
 * The receipt of one movement: a right-hand sheet, or docked beside the list (`docked`). It only
 * shows what the ledger row says: a related record link appears when the reason carries its
 * code, and the in-game chat button appears only inside Minecraft.
 */
export function TxDetail({ movement: m, onClose, docked = false }: { movement: Movement; onClose: () => void; docked?: boolean }) {
  const t = useTranslations("starbank");
  const locale = useLocale();
  const text = useMovementText()(m);
  const cat = CATEGORIES[m.category];
  const [copied, setCopied] = React.useState(false);
  const [inGame, setInGame] = React.useState(false);
  React.useEffect(() => setInGame(isMinecraft()), []);

  const dirLabel = m.internal ? t("recibo.internal") : m.direction === "in" ? t("recibo.received") : t("recibo.sent");
  const typeLabel = m.type && KNOWN_TYPES.has(m.type) ? t(`recibo.type.${m.type}`) : t("recibo.type.other");
  const rows: Array<[string, React.ReactNode]> = [
    [t("recibo.date"), fmtDate(m.date, "long", locale)],
    [t("recibo.time"), fmtTime(m.date, locale)],
    [t("recibo.account"), text.account],
    ...(text.madeBy ? [[t("recibo.madeBy"), text.madeBy] as [string, React.ReactNode]] : []),
    [t("recibo.concept"), m.reason || "—"],
    [t("recibo.balanceAfter"), <Money key="bal" value={m.balanceAfter} />],
    [t("recibo.ledgerType"), typeLabel],
  ];

  async function copyRef() {
    try {
      await navigator.clipboard.writeText(m.ref);
      setCopied(true);
      toast(t("recibo.copiedToast", { ref: m.ref }));
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("common.errorGeneric"));
    }
  }

  async function sendToChat() {
    const amount = m.internal ? `${m.amount} ₽` : `${m.direction === "in" ? "+" : "-"}${m.amount} ₽`;
    const res = await sendChatMessage(t("recibo.chatMessage", { ref: m.ref, amount, concept: m.reason || typeLabel }));
    if (res.error) toast.error(t("common.errorGeneric"));
    else toast(t("recibo.chatToast"));
  }

  // The recipient is searched by the raw Minecraft name (the row's display name swaps "_" for a space).
  const repeatParams = canRepeat(m)
    ? new URLSearchParams({ ...repeatPaymentParams(m), para: m.raw.toName || m.raw.displayName || m.counterparty })
    : null;

  // An outgoing payment to someone can be divided afterwards: the amount and concept prefill Dividir un gasto.
  const splitParams = m.direction === "out" && !m.internal && m.amount > 0
    ? new URLSearchParams({ modo: "dividir", importe: String(m.amount), ...(m.reason ? { concepto: m.reason.slice(0, 60) } : {}) })
    : null;

  const body = (
    <>
      <div className="rounded-sb-md border border-sb-border bg-sb-surface-2 p-5">
        <div className="flex items-center gap-3">
          <MovementAvatar m={m} size={48} />
          <div className="min-w-0">
            <b className="block truncate text-[1rem] text-sb-fg">{text.title}</b>
            <span className="block truncate text-[0.78125rem] text-sb-fg-muted">{text.sub}</span>
          </div>
        </div>
        <p className="mb-0 mt-4 text-[0.78125rem] text-sb-fg-muted">{dirLabel}</p>
        <div className={cn("font-sb-display text-[2.25rem] font-extrabold leading-tight tracking-[-0.03em]", m.internal ? "text-sb-fg" : m.direction === "in" ? "text-sb-pos" : "text-sb-fg")}>
          {m.internal ? <Money value={m.amount} /> : <Money value={m.direction === "in" ? m.amount : -m.amount} signed />}
        </div>
        <div className="mt-1"><CategoryChip category={cat} label={t(cat.labelKey)} /></div>
        <div aria-hidden="true" className="-mx-5 my-4 border-t border-dashed border-sb-border-strong" />
        <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2.5 text-[0.84375rem]">
          {rows.map(([k, v]) => (
            <React.Fragment key={k}>
              <dt className="text-sb-fg-muted">{k}</dt>
              <dd className="m-0 break-words text-right font-semibold text-sb-fg">{v}</dd>
            </React.Fragment>
          ))}
          <dt className="text-sb-fg-muted">{t("recibo.reference")}</dt>
          <dd className="m-0 text-right font-sb-mono text-[0.8125rem] font-semibold text-sb-fg">{m.ref}</dd>
        </dl>
      </div>

      {m.relatedLink && (
        <Button variant="neutral" href={m.relatedLink.href} onClick={onClose} className="w-full justify-between">
          {t(`recibo.link.${m.relatedLink.kind}`, { code: m.relatedLink.code })}
          <Ico name="chevR" size={14} />
        </Button>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="neutral" onClick={copyRef}>
          <Ico name={copied ? "check" : "copy"} size={16} /> {copied ? t("common.copied") : t("recibo.copyRef")}
        </Button>
        {inGame && (
          <Button variant="neutral" onClick={sendToChat}>
            <Ico name="send" size={16} /> {t("recibo.chat")}
          </Button>
        )}
        {splitParams && (
          <Button variant="neutral" href={`${BASE}/enviar?${splitParams.toString()}`}>
            <Ico name="users" size={16} /> {t("recibo.split")}
          </Button>
        )}
        {repeatParams && (
          <Button variant="neutral" href={`${BASE}/enviar?${repeatParams.toString()}`}>
            <Ico name="refresh" size={16} /> {t("recibo.repeat")}
          </Button>
        )}
      </div>

      <ReportSection key={m.id} movement={m} />
    </>
  );
  return docked
    ? <ReceiptPanel title={t("recibo.title")} onClose={onClose}>{body}</ReceiptPanel>
    : <Sheet title={t("recibo.title")} width={480} onClose={onClose}>{body}</Sheet>;
}
