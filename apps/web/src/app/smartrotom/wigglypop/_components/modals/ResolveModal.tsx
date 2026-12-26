"use client"

import { useTranslations } from "next-intl"
import type { WpIncidentResolution, WpOrder, WpTrade, WpTradeResolution } from "../../_types/market.types"
import { fmt } from "../../_utils/format"
import { wpErrorKey } from "../../_utils/errors"
import { useResolveIncident, useResolveTrade } from "../../_hooks/queries"
import { Button, Icon, Modal, ModalHead } from "../ui"

/**
 * WINGULL2_ADMIN's ruling on an incident, behind one confirmation that names what moves and
 * to whom: `liberar` pays the seller, `devolver` refunds the buyer. It cannot be undone,
 * and nothing resolves on its own: no deal leaves `revision` without this click.
 */
export function ResolveModal({
  order,
  resolution,
  trade,
  tradeResolution,
  onClose,
}: {
  order?: WpOrder
  resolution?: WpIncidentResolution
  /** A trade incident: no money moves, `liberar` closes the swap as completed, `devolver` calls it off. */
  trade?: WpTrade
  tradeResolution?: WpTradeResolution
  onClose: () => void
}) {
  const t = useTranslations("wigglypop")
  const resolveOrder = useResolveIncident()
  const resolveTrade = useResolveTrade()
  if (trade && tradeResolution) {
    const complete = tradeResolution === "liberar"
    const title = complete ? t("resolve.tradeCompleteTitle") : t("resolve.tradeCancelTitle")
    return (
      <Modal label={title} onClose={onClose}>
        <ModalHead title={title} onClose={onClose} />
        <div className="wp-dlg-body">
          <p className="wp-muted">
            {t(complete ? "resolve.tradeCompleteBody" : "resolve.tradeCancelBody", {
              proposer: trade.proposer.username,
              owner: trade.owner.username,
            })}
          </p>
          {resolveTrade.isError && (
            <div className="wp-note wp-bad" role="alert">
              <Icon name="alert" size={18} className="wp-i" />
              <span>{t(wpErrorKey(resolveTrade.error))}</span>
            </div>
          )}
        </div>
        <div className="wp-dlg-foot">
          <Button variant="neutral" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          <Button
            variant="accent"
            loading={resolveTrade.isPending}
            onClick={() => resolveTrade.mutate({ tradeId: trade.id, resolution: tradeResolution }, { onSuccess: onClose })}
          >
            {title}
          </Button>
        </div>
      </Modal>
    )
  }
  if (!order || !resolution) return null
  const resolve = resolveOrder
  const release = resolution === "liberar"
  const seller = order.lines[0]?.seller.username ?? ""
  const title = release ? t("resolve.releaseTitle") : t("resolve.refundTitle")

  return (
    <Modal label={title} onClose={onClose}>
      <ModalHead title={title} onClose={onClose} />
      <div className="wp-dlg-body">
        <p className="wp-muted">
          {release
            ? t("resolve.releaseBody", { amount: fmt(order.subtotal), seller })
            : t("resolve.refundBody", { amount: fmt(order.total), buyer: order.buyer.username })}
        </p>
        {resolve.isError && (
          <div className="wp-note wp-bad" role="alert">
            <Icon name="alert" size={18} className="wp-i" />
            <span>{t(wpErrorKey(resolve.error))}</span>
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("common.cancel")}
        </Button>
        <Button
          variant="accent"
          loading={resolve.isPending}
          onClick={() => resolve.mutate({ orderId: order.id, resolution }, { onSuccess: onClose })}
        >
          {title}
        </Button>
      </div>
    </Modal>
  )
}
