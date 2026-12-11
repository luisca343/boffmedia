"use client";
import * as React from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { Sheet, CategoryChip, Button, Ico, Money, toast } from "./ui";
import { MovementAvatar, useMovementText } from "./TxRow";
import { CATEGORIES } from "../_utils/categories";
import { fmtDate, fmtTime } from "../_utils/format";
import { canRepeat, repeatPaymentParams } from "../_utils/movements";
import { isMinecraft } from "@/services/mcef/mcefHelper";
import { sendChatMessage } from "@/services/mcef/mcefApi";
import type { Movement } from "../_types";

const BASE = "/smartrotom/starbank";
const KNOWN_TYPES = new Set(["TRANSFERENCIA", "COMPRA", "VENTA", "PREMIO", "DERROTA_ENTRENADOR", "DEPOSITO", "RETIRO", "MULTA", "TASA", "AJUSTE", "SUBASTA", "RECOMPENSA", "MERCADO", "VENTA_P2P"]);

/**
 * The receipt of one movement, in the right-hand sheet. It only shows what the ledger row
 * says: a related record link appears when the reason carries its code, and the in-game chat
 * button appears only inside Minecraft.
 */
export function TxDetail({ movement: m, onClose }: { movement: Movement; onClose: () => void }) {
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

  return (
    <Sheet title={t("recibo.title")} width={480} onClose={onClose}>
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
    </Sheet>
  );
}
