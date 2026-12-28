"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpIncidentReason, WpOrder, WpTrade } from "../../_types/market.types"
import { lotOfOrder } from "../../_utils/deals"
import { wpErrorKey } from "../../_utils/errors"
import { useConfig, useOpenIncident, useOpenTradeIncident } from "../../_hooks/queries"
import { Button, Icon, Modal, ModalHead, Textarea } from "../ui"

const REASONS: WpIncidentReason[] = ["no_recibido", "distinto", "otro"]

/**
 * Open the incident of a delivered order (or, with `trade`, of a trade after a handover was
 * marked: no money is held there, the dialog says the team will review it). It freezes the
 * deal until a WINGULL2_ADMIN rules, so the text is required (the server's own min/max from `useConfig`) and the
 * dialog says plainly what the click does. A failure is mapped from its code and shown
 * here; what the player typed stays.
 */
export function IncidentModal({
  order,
  trade,
  initialReason,
  onClose,
}: {
  order?: WpOrder
  trade?: WpTrade
  initialReason: WpIncidentReason
  onClose: () => void
}) {
  const t = useTranslations("wigglypop")
  const { data: config } = useConfig()
  const openOrder = useOpenIncident()
  const openTrade = useOpenTradeIncident()
  const open = trade ? openTrade : openOrder
  const [reason, setReason] = useState<WpIncidentReason>(initialReason)
  const [text, setText] = useState("")

  const min = config?.incidentTextMin ?? 10
  const max = config?.incidentTextMax ?? 500
  const len = text.trim().length
  const valid = len >= min && len <= max

  return (
    <Modal label={t("incident.title")} onClose={onClose}>
      <ModalHead title={t("incident.title")} onClose={onClose} />
      <div className="wp-dlg-body">
        <p className="wp-muted">{trade ? t("incident.introTrade") : t("incident.intro")}</p>
        {order && lotOfOrder(order) && <p className="wp-muted">{t("incident.lotNote", { count: lotOfOrder(order)?.count ?? 0 })}</p>}
        <div className="wp-col" style={{ gap: 6 }} role="radiogroup" aria-label={t("incident.reasonAria")}>
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={reason === r}
              className={cn("wp-radio", reason === r && "wp-on")}
              onClick={() => setReason(r)}
            >
              <span className="wp-o" />
              {t(`incident.reason.${r}`)}
            </button>
          ))}
        </div>
        <label className="wp-field">
          <span className="wp-lab">{t("incident.details")}</span>
          <Textarea
            value={text}
            maxLength={max}
            placeholder={t("incident.placeholder")}
            aria-describedby="wp-incident-count"
            onChange={(e) => setText(e.target.value)}
          />
          <span id="wp-incident-count" className={cn("wp-faint wp-num", len > 0 && !valid && "wp-txt-bad")} style={{ fontSize: 12.5 }}>
            {t("incident.counter", { count: len, min, max })}
          </span>
        </label>
        {open.isError && (
          <div className="wp-note wp-bad" role="alert">
            <Icon name="alert" size={18} className="wp-i" />
            <span>{t(wpErrorKey(open.error))}</span>
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button
          variant="accent"
          loading={open.isPending}
          disabled={!valid}
          onClick={() => {
            const body = { reason, text: text.trim() }
            if (trade) openTrade.mutate({ tradeId: trade.id, ...body }, { onSuccess: onClose })
            else if (order) openOrder.mutate({ orderId: order.id, ...body }, { onSuccess: onClose })
          }}
        >
          <Icon name="flag" size={16} />
          {t("incident.submit")}
        </Button>
      </div>
    </Modal>
  )
}
