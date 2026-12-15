"use client"

import Link from "next/link"
import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpDeal, WpDealAction, WpIncidentReason, WpIncidentResolution, WpSeller } from "../../_types/market.types"
import { reviewableSellers } from "../../_utils/deals"
import { fmt, timeAgo } from "../../_utils/format"
import { MARKET_PATH, marketHref } from "../../_hooks/useMarketUrl"
import { useCancelOrder, useConfirmOrder, useMarkTransferred } from "../../_hooks/queries"
import { SellerAva } from "../detail/ListingDetail"
import { ListingWall } from "../ListingCard"
import { AskSellerModal } from "../modals/AskSellerModal"
import { IncidentModal } from "../modals/IncidentModal"
import { ResolveModal } from "../modals/ResolveModal"
import { ReviewModal } from "../modals/ReviewModal"
import { Button, Icon, Modal, ModalHead, type IconName } from "../ui"
import { buttonClasses } from "../ui/Button"
import { dealArt, dealTitle } from "./DealList"

type Dialog =
  | null
  | { type: "incident"; reason: WpIncidentReason }
  | { type: "resolve"; resolution: WpIncidentResolution }
  | { type: "cancel" }
  | { type: "review"; seller: WpSeller }
  | { type: "ask" }

/** The state of the deal told from the viewer's seat: the box that says what to do next. */
function todoFor(t: ReturnType<typeof useTranslations>, d: WpDeal) {
  const who = d.counterpart.name
  const amount = fmt(d.amount)
  const total = fmt(d.order.total)
  const base = (cls: "" | "wp-wait" | "wp-done" | "wp-bad", key: string, values?: Record<string, string>) => ({
    cls,
    title: t(`deals.todo.${key}.title`, values),
    body: t(`deals.todo.${key}.body`, values),
  })
  if (d.side === "admin") {
    if (d.state === "revision" && d.actions.length > 0)
      return base("wp-bad", "adminResolve", { buyer: d.order.buyer.username, seller: d.order.lines[0]?.seller.username ?? "", total })
    return base(d.turn === "done" ? "wp-done" : "wp-wait", "adminNone")
  }
  if (d.state === "revision") return base("wp-bad", d.side === "seller" ? "sellerReview" : "buyerReview", { amount })
  if (d.side === "buyer") {
    if (d.state === "escrow") return base("wp-wait", "buyerEscrow", { who })
    if (d.state === "transferido") return base("", "buyerTransferred", { who })
    if (d.state === "completado") return base("wp-done", "buyerDone", { who })
    return base("wp-wait", "buyerCancelled", { total })
  }
  if (d.state === "escrow") return base("", "sellerEscrow", { who, amount })
  if (d.state === "transferido") return base("wp-wait", "sellerTransferred", { who })
  if (d.state === "completado") return base("wp-done", "sellerDone", { amount })
  return base("wp-wait", "sellerCancelled", { who })
}

const ACTION_ICON: Partial<Record<WpDealAction, IconName>> = {
  markDelivered: "send",
  confirmReceipt: "check",
  openIncident: "flag",
}

/**
 * One deal. Only the buttons the server will accept for this player in this state are shown
 * (they come from `dealFromOrder`): buyer escrow can only cancel, the seller delivers or
 * cancels, a `transferido` order is confirmed (buyer) or reported (either), `revision` is
 * waiting for a ROTOM_ADMIN, who rules with two buttons. «Cancelar» is not offered once the
 * seller may have handed the goods over. Chat and valoraciones arrive in a later slice.
 */
export function DealDetail({ deal: d, onBack }: { deal: WpDeal; onBack: () => void }) {
  const t = useTranslations("wigglypop")
  const [dialog, setDialog] = useState<Dialog>(null)
  const confirm = useConfirmOrder()
  const deliver = useMarkTransferred()
  const cancel = useCancelOrder()
  const o = d.order
  const line = o.lines[0]
  const todo = todoFor(t, d)
  const toReview = reviewableSellers(d)
  const busy = confirm.isPending || deliver.isPending || cancel.isPending
  const buyer = d.side === "buyer"
  const protectionFee = o.fee
  const listingId = line?.listingId

  const run = (a: WpDealAction) => {
    if (a === "confirmReceipt") confirm.mutate(o.id)
    else if (a === "markDelivered") deliver.mutate(o.id)
    else if (a === "cancelOrder") setDialog({ type: "cancel" })
    else if (a === "openIncident") setDialog({ type: "incident", reason: buyer ? "no_recibido" : "otro" })
    else setDialog({ type: "resolve", resolution: a === "resolveRelease" ? "liberar" : "devolver" })
  }
  const primary: WpDealAction[] = ["markDelivered", "confirmReceipt", "resolveRelease"]
  const label = (a: WpDealAction) =>
    a === "cancelOrder"
      ? buyer
        ? t("deals.act.cancelOrder", { total: fmt(o.total) })
        : t("deals.act.cancelSale")
      : a === "openIncident" && buyer
        ? t("deals.act.notReceived")
        : t(`deals.act.${a}`)

  const stepLabels = [
    { label: t("deals.step.paid"), sub: t("deals.stepSub.paid", { amount: fmt(buyer || d.side === "admin" ? o.total : d.amount) }) },
    {
      label: buyer || d.side === "admin" ? t("deals.step.delivery") : t("deals.step.deliver"),
      sub: buyer ? t("deals.stepSub.deliveryBuyer", { who: d.counterpart.name }) : t("deals.stepSub.deliverySeller"),
    },
    {
      label: buyer || d.side === "admin" ? t("deals.step.received") : t("deals.step.collect"),
      sub: buyer ? t("deals.stepSub.receivedBuyer") : t("deals.stepSub.receivedSeller", { who: d.counterpart.name }),
    },
  ]
  const money = buyer || d.side === "admin"
    ? [
        [t("common.price"), `₽${fmt(o.subtotal)}`, false],
        [t("deals.money.protection"), `₽${fmt(protectionFee)}`, false],
        [t("deals.money.totalPaid"), `₽${fmt(o.total)}`, true],
      ]
    : [
        [t("common.price"), `₽${fmt(d.amount)}`, false],
        [t("deals.money.sellerFee"), "₽0", false],
        [t("deals.money.youCollect"), `₽${fmt(d.amount)}`, true],
      ]
  const other =
    d.side === "buyer"
      ? { role: t("deals.role.seller"), uuid: d.counterpart.uuid, name: d.counterpart.name }
      : { role: t("deals.role.buyer"), uuid: o.buyer.uuid, name: o.buyer.username }

  return (
    <div className="wp-tr-in">
      <button type="button" className="wp-btn wp-ghost wp-sm wp-tr-back" style={{ alignSelf: "flex-start" }} onClick={onBack}>
        <Icon name="arrowL" size={15} />
        {t("deals.title")}
      </button>

      <div className="wp-dealhead">
        <ListingWall listing={dealArt(d)} className="wp-thumb wp-lg" />
        <div className="wp-col wp-grow" style={{ gap: 3, minWidth: 180 }}>
          <span className="wp-kick">{t(`deals.kind.${d.kind}`)}</span>
          <h2>{dealTitle(d)}</h2>
          <span className="wp-faint" style={{ fontSize: 12.5 }}>
            {o.code} · {t("deals.updated", { ago: timeAgo(o.createdAt) })}
          </span>
        </div>
        <span className={cn("wp-chip", d.chip !== "plain" && `wp-${d.chip}`)}>{t(`deals.chip.${d.chipKey}`)}</span>
        {listingId ? (
          <Link href={marketHref({ anuncio: listingId })} className={buttonClasses({ variant: "neutral", size: "sm" })}>
            {t("deals.viewListing")}
          </Link>
        ) : null}
      </div>

      <div className={cn("wp-todo", todo.cls)}>
        <h3>{todo.title}</h3>
        <p>{todo.body}</p>
        {d.actions.length > 0 && (
          <div className="wp-acts">
            {d.actions.map((a) => (
              <Button
                key={a}
                variant={primary.includes(a) ? "accent" : a === "cancelOrder" ? "bad" : "neutral"}
                size={primary.includes(a) ? "lg" : "md"}
                disabled={busy}
                loading={busy && ((a === "confirmReceipt" && confirm.isPending) || (a === "markDelivered" && deliver.isPending))}
                className={a === "cancelOrder" ? "wp-ghost" : undefined}
                onClick={() => run(a)}
              >
                {ACTION_ICON[a] && <Icon name={ACTION_ICON[a]!} size={16} />}
                {label(a)}
              </Button>
            ))}
          </div>
        )}
      </div>

      {toReview.length > 0 && (
        <div className="wp-note wp-ok">
          <Icon name="star" size={18} className="wp-i" />
          <span className="wp-col wp-grow" style={{ gap: 8 }}>
            <span>{t("review.prompt")}</span>
            <span className="wp-row wp-wrap">
              {toReview.map((s) => (
                <Button key={s.uuid} variant="neutral" size="sm" onClick={() => setDialog({ type: "review", seller: s })}>
                  {t("review.action", { who: s.username })}
                </Button>
              ))}
            </span>
          </span>
        </div>
      )}

      {o.incident && (
        <div className="wp-note wp-bad">
          <Icon name="flag" size={18} className="wp-i" />
          <span>
            <b>{t(`incident.reason.${o.incident.reason}`)}.</b> {o.incident.text}
            {o.incident.resolution && (
              <>
                {" "}
                <b>{t(`deals.resolved.${o.incident.resolution}`)}</b>
              </>
            )}
          </span>
        </div>
      )}

      <div className="wp-panel wp-pad">
        <div className="wp-steps">
          {d.steps.map((s, i) => (
            <div
              key={s.key}
              className={cn(
                "wp-step",
                s.status === "done" && "wp-done",
                s.status === "now" && "wp-now",
                s.status === "bad" && "wp-bad",
                i === d.steps.length - 1 && "wp-last",
              )}
            >
              <span className="wp-pin">{s.status === "done" ? <Icon name="check" size={14} stroke={3} /> : i + 1}</span>
              <span className="wp-tx">
                <b>{stepLabels[i].label}</b>
                <small>{stepLabels[i].sub}</small>
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="wp-two">
        <div className="wp-panel wp-pad wp-col" style={{ gap: 10 }}>
          <h3 className="wp-hd" style={{ fontSize: 16 }}>
            {t("deals.money.title")}
          </h3>
          <div className="wp-sum">
            {money.map(([k, v, tot]) => (
              <div key={String(k)} className={cn("wp-ln", tot && "wp-tot")}>
                <span>{k}</span>
                <b className="wp-num">{v}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="wp-panel wp-pad wp-col" style={{ gap: 10 }}>
          <h3 className="wp-hd" style={{ fontSize: 16 }}>
            {other.role}
          </h3>
          <div className="wp-row">
            <SellerAva seller={{ uuid: other.uuid, username: other.name }} />
            <div className="wp-col wp-grow" style={{ gap: 0 }}>
              <b className="wp-trunc">{other.name}</b>
            </div>
          </div>
          <div className="wp-row wp-wrap">
            {d.side !== "admin" && (
              <Button variant="neutral" size="sm" onClick={() => setDialog({ type: "ask" })}>
                <Icon name="chat" size={15} />
                {t("ask.writeTo", { who: other.name })}
              </Button>
            )}
            <Link href={`${MARKET_PATH}/vendedor/${other.uuid}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
              {t("detail.viewStall")}
            </Link>
          </div>
        </div>
      </div>

      {(d.state === "escrow" || d.state === "transferido") && (
        <div className="wp-note">
          <Icon name="handshake" size={18} className="wp-i" />
          <span>{buyer ? t("deals.how.buyer") : t("deals.how.seller")}</span>
        </div>
      )}

      {dialog?.type === "ask" && (
        <AskSellerModal other={{ uuid: other.uuid, username: other.name }} dealCode={o.code} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "incident" && (
        <IncidentModal order={o} initialReason={dialog.reason} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "review" && (
        <ReviewModal order={o} seller={dialog.seller} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "resolve" && (
        <ResolveModal order={o} resolution={dialog.resolution} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "cancel" && (
        <Modal label={t("deals.cancelTitle")} onClose={() => setDialog(null)}>
          <ModalHead title={buyer ? t("deals.cancelTitle") : t("deals.cancelSaleTitle")} onClose={() => setDialog(null)} />
          <div className="wp-dlg-body">
            <p className="wp-muted">
              {buyer ? t("deals.cancelBody", { total: fmt(o.total) }) : t("deals.cancelSaleBody", { who: d.counterpart.name })}
            </p>
          </div>
          <div className="wp-dlg-foot">
            <Button variant="neutral" onClick={() => setDialog(null)}>
              {t("deals.keepDeal")}
            </Button>
            <Button
              variant="accent"
              loading={cancel.isPending}
              onClick={() => cancel.mutate(o.id, { onSuccess: () => setDialog(null) })}
            >
              {buyer ? t("deals.act.cancelConfirm") : t("deals.act.cancelSale")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
