"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpOrder, WpSeller } from "../../_types/market.types"
import { wpErrorKey } from "../../_utils/errors"
import { useCreateReview } from "../../_hooks/queries"
import { Button, Icon, Modal, ModalHead, toast } from "../ui"

export const REVIEW_MAX = 300

/**
 * Review one seller of a completed order: 1 to 5 stars and up to 300 characters. One review
 * per (order, seller): a second is refused and the dialog shows the mapped message, keeping
 * what was typed.
 */
export function ReviewModal({
  order,
  seller,
  onClose,
}: {
  order: WpOrder
  seller: WpSeller
  onClose: () => void
}) {
  const t = useTranslations("wigglypop")
  const review = useCreateReview()
  const [stars, setStars] = useState(5)
  const [text, setText] = useState("")

  const send = () =>
    review.mutate(
      { orderId: order.id, sellerUuid: seller.uuid, rating: stars, body: text.trim() || undefined },
      {
        onSuccess: () => {
          toast(t("toast.reviewSent"), "success")
          onClose()
        },
      },
    )

  return (
    <Modal label={t("review.title", { who: seller.username })} onClose={onClose}>
      <ModalHead title={t("review.title", { who: seller.username })} sub={t("review.prompt")} onClose={onClose} />
      <div className="wp-dlg-body">
        <div className="wp-row wp-wrap">
          <div className="wp-rate" role="group" aria-label={t("review.starsAria")}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={cn(n <= stars && "wp-on")}
                aria-pressed={n <= stars}
                aria-label={t("review.star", { count: n })}
                onClick={() => setStars(n)}
              >
                <Icon name="star" size={28} filled className="wp-i" />
              </button>
            ))}
          </div>
          <b>{t(`review.stars.${stars}`)}</b>
        </div>
        <label className="wp-field">
          <span className="wp-lab">{t("review.bodyLabel")}</span>
          <textarea
            className="wp-inp"
            value={text}
            maxLength={REVIEW_MAX}
            placeholder={t("review.bodyPlaceholder")}
            onChange={(e) => setText(e.target.value)}
          />
          <span className="wp-faint" style={{ fontSize: 12, alignSelf: "flex-end" }}>
            {t("review.count", { n: text.length, max: REVIEW_MAX })}
          </span>
        </label>
        {review.isError && (
          <div className="wp-verdict wp-low" role="alert">
            <Icon name="alert" size={15} />
            {t(wpErrorKey(review.error))}
          </div>
        )}
      </div>
      <div className="wp-dlg-foot">
        <Button variant="neutral" onClick={onClose}>
          {t("review.close")}
        </Button>
        <Button variant="accent" loading={review.isPending} onClick={send}>
          {t("review.send")}
        </Button>
      </div>
    </Modal>
  )
}
