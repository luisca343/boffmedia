"use client"

import { useTranslations } from "next-intl"
import type { WpIncidentResolution, WpOrder } from "../../_types/market.types"
import { fmt } from "../../_utils/format"
import { wpErrorKey } from "../../_utils/errors"
import { useResolveIncident } from "../../_hooks/queries"
import { Button, Icon, Modal, ModalHead } from "../ui"

/**
 * ROTOM_ADMIN's ruling on an incident, behind one confirmation that names what moves and
 * to whom: `liberar` pays the seller, `devolver` refunds the buyer. It cannot be undone,
 * and nothing resolves on its own: no deal leaves `revision` without this click.
 */
export function ResolveModal({
  order,
  resolution,
  onClose,
}: {
  order: WpOrder
  resolution: WpIncidentResolution
  onClose: () => void
}) {
  const t = useTranslations("wigglypop")
  const resolve = useResolveIncident()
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
