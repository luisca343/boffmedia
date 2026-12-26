"use client"

import Link from "next/link"
import { useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type {
  WpAnyDeal,
  WpMon,
  WpBidDeal,
  WpDeal,
  WpDealAction,
  WpIncidentReason,
  WpIncidentResolution,
  WpOfferAction,
  WpOfferDeal,
  WpSeller,
  WpTradeAction,
  WpTradeDeal,
  WpTradeResolution,
} from "../../_types/market.types"
import { hoursLeft, isOrderDeal, isTradeDeal, lotOfOrder, reviewableSellers } from "../../_utils/deals"
import { countdown, fmt, timeAgo } from "../../_utils/format"
import { protection } from "../../_utils/pricing"
import { wpErrorKey } from "../../_utils/errors"
import { MARKET_PATH, marketHref } from "../../_hooks/useMarketUrl"
import {
  useBalance,
  useCancelOrder,
  useConfig,
  useConfirmOrder,
  useListing,
  useMarkTransferred,
  useOfferAction,
  useTradeAction,
} from "../../_hooks/queries"
import { SellerAva } from "../detail/ListingDetail"
import { ListingWall } from "../ListingCard"
import { AskSellerModal } from "../modals/AskSellerModal"
import { BidModal } from "../modals/BidModal"
import { CounterOfferModal } from "../modals/CounterOfferModal"
import { IncidentModal } from "../modals/IncidentModal"
import { ResolveModal } from "../modals/ResolveModal"
import { ReviewModal } from "../modals/ReviewModal"
import { Button, Icon, Modal, ModalHead, Sprite, SpriteStage, type IconName } from "../ui"
import { buttonClasses } from "../ui/Button"
import { dealArt, dealTitle } from "./DealList"

type Dialog =
  | null
  | { type: "incident"; reason: WpIncidentReason }
  | { type: "resolve"; resolution: WpIncidentResolution }
  | { type: "cancel" }
  | { type: "confirm" }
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
  // Automatic custody: the server delivers, so the in-flight states read the same for both sides.
  if (d.auto && (d.state === "escrow" || d.state === "transferido")) {
    return base("wp-wait", d.side === "buyer" ? "autoBuyer" : "autoSeller", { who, amount })
  }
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
 * waiting for a WINGULL2_ADMIN, who rules with two buttons. «Cancelar» is not offered once the
 * seller may have handed the goods over. Chat and valoraciones arrive in a later slice.
 */
function OrderDealDetail({ deal: d, onBack }: { deal: WpDeal; onBack: () => void }) {
  const t = useTranslations("wigglypop")
  const locale = useLocale()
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
    // Confirming pays the seller out of escrow and cannot be undone: it always asks first.
    if (a === "confirmReceipt") setDialog({ type: "confirm" })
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
      label: d.auto ? t("deals.step.auto") : buyer || d.side === "admin" ? t("deals.step.delivery") : t("deals.step.deliver"),
      sub: d.auto
        ? t(buyer || d.side === "admin" ? "deals.stepSub.autoBuyer" : "deals.stepSub.autoSeller")
        : buyer
          ? t("deals.stepSub.deliveryBuyer", { who: d.counterpart.name })
          : t("deals.stepSub.deliverySeller"),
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
          {lotOfOrder(o) && (
            <span className="wp-muted" style={{ fontSize: 12.5 }}>
              {t("deals.lotNote", { count: lotOfOrder(o)?.count ?? 0 })}
            </span>
          )}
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
          <span>
            {d.auto
              ? buyer || d.side === "admin"
                ? t("deals.how.autoBuyer")
                : t("deals.how.autoSeller")
              : buyer
                ? t("deals.how.buyer")
                : t("deals.how.seller")}
          </span>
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
      {dialog?.type === "confirm" && (
        <Modal label={t("deals.confirmReceipt.title")} onClose={() => setDialog(null)}>
          <ModalHead title={t("deals.confirmReceipt.title")} onClose={() => setDialog(null)} />
          <div className="wp-dlg-body">
            <p>
              {t("deals.confirmReceipt.body", {
                amount: fmt(o.subtotal),
                who: new Intl.ListFormat(locale, { type: "conjunction" }).format([
                  ...new Set(o.lines.map((l) => l.seller.username).filter(Boolean)),
                ]),
              })}
            </p>
            <p className="wp-muted">{t("deals.confirmReceipt.final")}</p>
            {confirm.isError && (
              <div className="wp-note wp-bad" role="alert">
                <Icon name="alert" size={18} className="wp-i" />
                <span>{t(wpErrorKey(confirm.error))}</span>
              </div>
            )}
          </div>
          <div className="wp-dlg-foot">
            <Button variant="neutral" onClick={() => setDialog(null)}>
              {t("deals.confirmReceipt.notYet")}
            </Button>
            <Button
              variant="accent"
              loading={confirm.isPending}
              onClick={() => confirm.mutate(o.id, { onSuccess: () => setDialog(null) })}
            >
              {t("deals.confirmReceipt.cta", { amount: fmt(o.subtotal) })}
            </Button>
          </div>
        </Modal>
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

// ── offers and bids ──────────────────────────────────────────────────────────

type T = ReturnType<typeof useTranslations>

/** The head every offer and bid deal shares: art, what it is, its chip and the way back to the listing. */
function NegHead({ deal: d, onBack, sub }: { deal: WpOfferDeal | WpBidDeal | WpTradeDeal; onBack: () => void; sub: string }) {
  const t = useTranslations("wigglypop")
  const listingId = isTradeDeal(d) ? d.trade.listingId : d.kind === "puja" ? d.bid.listingId : d.offer.listingId
  return (
    <>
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
            {sub}
          </span>
        </div>
        <span className={cn("wp-chip", d.chip !== "plain" && `wp-${d.chip}`)}>{t(`deals.chip.${d.chipKey}`)}</span>
        <Link href={marketHref({ anuncio: listingId })} className={buttonClasses({ variant: "neutral", size: "sm" })}>
          {t("deals.viewListing")}
        </Link>
      </div>
    </>
  )
}

/** The money lines of the deal; the last one is the total row. */
function NegMoney({ lines }: { lines: Array<[string, string, boolean]> }) {
  const t = useTranslations("wigglypop")
  return (
    <div className="wp-panel wp-pad wp-col" style={{ gap: 10 }}>
      <h3 className="wp-hd" style={{ fontSize: 16 }}>
        {t("deals.money.title")}
      </h3>
      <div className="wp-sum">
        {lines.map(([k, v, tot]) => (
          <div key={k} className={cn("wp-ln", tot && "wp-tot")}>
            <span>{k}</span>
            <b className="wp-num">{v}</b>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Who is on the other side, with the way to write to them and to their stall. */
function NegOther({ role, other, onAsk }: { role: string; other: { uuid: string; name: string }; onAsk: () => void }) {
  const t = useTranslations("wigglypop")
  return (
    <div className="wp-panel wp-pad wp-col" style={{ gap: 10 }}>
      <h3 className="wp-hd" style={{ fontSize: 16 }}>
        {role}
      </h3>
      <div className="wp-row">
        <SellerAva seller={{ uuid: other.uuid, username: other.name }} />
        <div className="wp-col wp-grow" style={{ gap: 0 }}>
          <b className="wp-trunc">{other.name}</b>
        </div>
      </div>
      <div className="wp-row wp-wrap">
        <Button variant="neutral" size="sm" onClick={onAsk}>
          <Icon name="chat" size={15} />
          {t("ask.writeTo", { who: other.name })}
        </Button>
        {other.uuid && (
          <Link href={`${MARKET_PATH}/vendedor/${other.uuid}`} className={buttonClasses({ variant: "ghost", size: "sm" })}>
            {t("detail.viewStall")}
          </Link>
        )}
      </div>
    </div>
  )
}

function offerTodo(t: T, d: WpOfferDeal, total: number, short: boolean) {
  const who = d.counterpart.name
  const h = hoursLeft(d.offer.expiresAt)
  const dir = d.kind === "oferta-in" ? "In" : "Out"
  const part =
    d.state === "pendiente"
      ? "Pending"
      : d.state === "contra"
        ? short && dir === "Out"
          ? "CounterShort"
          : "Counter"
        : d.state === "aceptada"
          ? "Accepted"
          : d.state === "rechazada"
            ? "Rejected"
            : d.state === "retirada"
              ? "Withdrawn"
              : "Expired"
  const key = `offer${dir}${part}`
  const values = {
    who,
    amount: fmt(d.amount),
    offered: fmt(d.offer.amount),
    price: fmt(d.listing?.price ?? 0),
    total: fmt(total),
    expires: h === null ? "" : t("deals.expiresIn", { h }),
  }
  const cls: "" | "wp-wait" | "wp-done" = d.turn === "me" ? "" : d.state === "aceptada" ? "wp-done" : "wp-wait"
  return { cls, title: t(`deals.todo.${key}.title`, values), body: t(`deals.todo.${key}.body`, values) }
}

const OFFER_ICON: Partial<Record<WpOfferAction, IconName>> = { accept: "check", acceptCounter: "check" }

/**
 * An offer, from either seat (scenes trato-oferta and trato-contra). The buttons are the ones
 * `dealFromOffer` allows; the server decides again (authorship, expiry), and a refusal shows
 * here with its mapped message, keeping the deal open: an expired offer says so and the list refetches.
 * Accepting a counter pays for real, so it is disabled with «Te faltan» when the balance is short.
 */
function OfferDealDetail({ deal: d, onBack }: { deal: WpOfferDeal; onBack: () => void }) {
  const t = useTranslations("wigglypop")
  const [dialog, setDialog] = useState<null | "counter" | "ask">(null)
  const action = useOfferAction()
  const { data: config } = useConfig()
  const { data: balance } = useBalance()
  const o = d.offer
  const fee = config ? protection(d.amount, config.feeRate) : 0
  const total = d.amount + fee
  const buyerPays = d.side === "buyer"
  const short = buyerPays && balance !== undefined && total > balance
  const todo = offerTodo(t, d, total, short)
  const L = d.listing

  const run = (a: WpOfferAction) => {
    if (a === "counter") return setDialog("counter")
    const verb = a === "declineCounter" ? "reject" : a
    action.mutate({ id: o.id, verb })
  }
  const label = (a: WpOfferAction) =>
    a === "accept" || a === "acceptCounter" ? t("deals.act.accept", { amount: fmt(d.amount) }) : t(`deals.act.${a}`)
  const primary: WpOfferAction[] = ["accept", "acceptCounter"]

  const money: Array<[string, string, boolean]> =
    d.side === "seller"
      ? [
          [t("deals.money.yourPrice"), `₽${fmt(L?.price ?? 0)}`, false],
          [t("deals.money.offerOf", { who: d.counterpart.name }), `₽${fmt(o.amount)}`, d.state !== "contra"],
          ...(o.counterAmount ? [[t("deals.money.yourCounter"), `₽${fmt(o.counterAmount)}`, true] as [string, string, boolean]] : []),
        ]
      : [
          [t("deals.money.listingPrice"), `₽${fmt(L?.price ?? 0)}`, false],
          [t("deals.money.yourOffer"), `₽${fmt(o.amount)}`, d.state !== "contra"],
          ...(o.counterAmount ? [[t("deals.money.counterOf", { who: d.counterpart.name }), `₽${fmt(o.counterAmount)}`, true] as [string, string, boolean]] : []),
        ]
  const other = { ...d.counterpart, role: d.side === "buyer" ? t("deals.role.seller") : t("deals.role.buyer") }

  return (
    <div className="wp-tr-in">
      <NegHead deal={d} onBack={onBack} sub={t("deals.updated", { ago: timeAgo(d.createdAt) })} />

      <div className={cn("wp-todo", todo.cls)}>
        <h3>{todo.title}</h3>
        <p>{todo.body}</p>
        {d.actions.length > 0 && (
          <div className="wp-acts">
            {d.actions.map((a) => (
              <Button
                key={a}
                variant={primary.includes(a) ? "accent" : a === "reject" || a === "withdraw" || a === "declineCounter" ? "bad" : "neutral"}
                size={primary.includes(a) ? "lg" : "md"}
                disabled={action.isPending || (a === "acceptCounter" && short)}
                loading={action.isPending && action.variables?.verb === (a === "declineCounter" ? "reject" : a)}
                className={a === "reject" || a === "withdraw" || a === "declineCounter" ? "wp-ghost" : undefined}
                onClick={() => run(a)}
              >
                {OFFER_ICON[a] && <Icon name={OFFER_ICON[a]!} size={16} />}
                {label(a)}
              </Button>
            ))}
          </div>
        )}
      </div>

      {action.isError && (
        <div className="wp-note wp-bad" role="alert">
          <Icon name="alert" size={18} className="wp-i" />
          <span>{t(wpErrorKey(action.error))}</span>
        </div>
      )}
      {short && d.state === "contra" && (
        <div className="wp-note wp-bad" role="alert">
          <Icon name="alert" size={18} className="wp-i" />
          <span>
            <b>{t("buy.shortTitle")}</b> {t("deals.offerShort", { amount: fmt(total - (balance ?? 0)) })}{" "}
            <Link href="/smartrotom/starbank" className="underline">
              {t("buy.goStarbank")}
            </Link>
          </span>
        </div>
      )}

      <div className="wp-two">
        <NegMoney lines={money} />
        <NegOther role={other.role} other={other} onAsk={() => setDialog("ask")} />
      </div>

      {dialog === "counter" && <CounterOfferModal deal={d} onClose={() => setDialog(null)} />}
      {dialog === "ask" && (
        <AskSellerModal other={{ uuid: other.uuid, username: other.name }} listing={L ?? undefined} onClose={() => setDialog(null)} />
      )}
    </div>
  )
}

/**
 * The viewer's standing in an auction (scene trato-puja). Nothing here moves money: a bid is only
 * charged to the winner when the auction closes. Outbid and still running, the one button is
 * «Pujar ₽N» with the fresh listing (so the dialog's minimum is live); a won auction already has its
 * order, which lists on its own.
 */
function BidDealDetail({ deal: d, onBack }: { deal: WpBidDeal; onBack: () => void }) {
  const t = useTranslations("wigglypop")
  const [dialog, setDialog] = useState<null | "bid" | "ask">(null)
  const { data: config } = useConfig()
  const { data: fresh } = useListing(d.state === "superada" ? d.bid.listingId : null)
  const b = d.bid
  const left = b.endsAt ? countdown(b.endsAt, t("status.auctionEnded")) : null
  const nextBid = b.minNextBid ?? (fresh ? ((fresh.bids ?? 0) > 0 ? (fresh.currentBid ?? fresh.price) + (fresh.minIncrement ?? 1) : (fresh.currentBid ?? fresh.price)) : b.currentBid + (d.listing?.minIncrement ?? 1))
  const total = b.amount + (config ? protection(b.amount, config.feeRate) : 0)
  const values = {
    amount: fmt(b.amount),
    current: fmt(b.currentBid),
    total: fmt(total),
    ends: left && !left.over ? ` ${t("deals.endsIn", { left: left.text })}` : "",
  }
  const key = d.state === "superada" ? "bidOutbid" : d.state === "ganando" ? "bidWinning" : d.state === "ganada" ? "bidWon" : "bidLost"
  const cls: "" | "wp-wait" | "wp-done" = d.state === "superada" ? "" : d.state === "perdida" ? "wp-wait" : "wp-done"
  const money: Array<[string, string, boolean]> = [
    [t("deals.money.yourBid"), `₽${fmt(b.amount)}`, false],
    [t("deals.money.currentBid"), `₽${fmt(b.currentBid)}`, true],
  ]

  return (
    <div className="wp-tr-in">
      <NegHead deal={d} onBack={onBack} sub={t("deals.updated", { ago: timeAgo(d.createdAt) })} />

      <div className={cn("wp-todo", cls)}>
        <h3>{t(`deals.todo.${key}.title`, values)}</h3>
        <p>{t(`deals.todo.${key}.body`, values)}</p>
        {d.state === "superada" && (
          <div className="wp-acts">
            <Button variant="accent" size="lg" loading={!fresh} disabled={!fresh} onClick={() => setDialog("bid")}>
              <Icon name="gavel" size={16} />
              {t("deals.act.rebid", { amount: fmt(nextBid) })}
            </Button>
          </div>
        )}
      </div>

      <div className="wp-two">
        <NegMoney lines={money} />
        {d.counterpart.uuid ? (
          <NegOther role={t("deals.role.seller")} other={d.counterpart} onAsk={() => setDialog("ask")} />
        ) : null}
      </div>

      {dialog === "bid" && fresh && <BidModal listing={fresh} onClose={() => setDialog(null)} />}
      {dialog === "ask" && (
        <AskSellerModal
          other={{ uuid: d.counterpart.uuid, username: d.counterpart.name }}
          listing={d.listing ?? undefined}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  )
}

// ── trades ───────────────────────────────────────────────────────────────────

type TradeDialog = null | "ask" | "cancel" | "confirm" | { type: "incident" } | { type: "resolve"; resolution: WpTradeResolution }

/** The box that says what to do next, from the viewer's seat (scene trato-cambio). */
function tradeTodo(t: T, d: WpTradeDeal) {
  const who = d.counterpart.name
  const mon = d.trade.offered.name
  const listed = d.listing?.mons[0]?.name ?? d.trade.listingTitle
  let key: string
  let cls: "" | "wp-wait" | "wp-done" | "wp-bad" = ""
  if (d.side === "admin") {
    if (d.state === "revision" && d.actions.length > 0) key = "tradeAdminResolve"
    else {
      key = "tradeAdminNone"
      cls = d.turn === "done" ? "wp-done" : "wp-wait"
    }
  } else if (d.state === "revision") {
    key = "tradeRevision"
    cls = "wp-bad"
  } else if (d.state === "pendiente") {
    key = d.side === "owner" ? "tradeInPending" : "tradeOutPending"
    if (d.side === "proposer") cls = "wp-wait"
  } else if (d.state === "acordado") {
    if (!d.mine.delivered) key = d.theirs.delivered ? "tradeBoth" : "tradeDeliver"
    else if (d.theirs.delivered && !d.mine.confirmed) key = "tradeConfirm"
    else {
      key = d.mine.confirmed ? "tradeWaitConfirm" : "tradeWaitDeliver"
      cls = "wp-wait"
    }
  } else if (d.state === "completado") {
    key = "tradeDone"
    cls = "wp-done"
  } else if (d.state === "rechazada") {
    key = d.side === "owner" ? "tradeRejectedIn" : "tradeRejectedOut"
    cls = "wp-wait"
  } else {
    key = "tradeCancelled"
    cls = "wp-wait"
  }
  const values = {
    who,
    mon,
    listed,
    proposer: d.trade.proposer.username,
    owner: d.trade.owner.username,
    wants: d.listing?.wants?.length ? d.listing.wants.join(" · ") : "",
  }
  return { cls, title: t(`deals.todo.${key}.title`, values), body: t(`deals.todo.${key}.body`, values) }
}

const TRADE_ICON: Partial<Record<WpTradeAction, IconName>> = {
  accept: "swap",
  markDelivered: "send",
  confirmReceipt: "check",
  openIncident: "flag",
}

/** One side's piece of the swap: the Pokémon, whose it is and what it is. */
function SwapSide({ mon, kicker, wall }: { mon: WpMon | undefined; kicker: string; wall: React.ReactNode }) {
  const t = useTranslations("wigglypop")
  return (
    <div className="wp-side">
      {wall}
      <div className="wp-col" style={{ gap: 0, minWidth: 0 }}>
        <span className="wp-kick">{kicker}</span>
        <b className="wp-trunc">{mon?.name ?? "—"}</b>
        {mon && (
          <span className="wp-muted" style={{ fontSize: 12.5 }}>
            {t("deals.tradeSub", { level: mon.level, iv: Math.round(mon.ivPct), nature: mon.nature })}
          </span>
        )}
      </div>
    </div>
  )
}

/**
 * A trade, from either seat (scene trato-cambio). Moves no money: both players meet in the game,
 * do /trade, and each marks «Yo he entregado», then «Confirmar recepción» once the other has
 * delivered. The buttons are the ones `dealFromTrade` allows; the server decides again and a
 * refusal (the other side moved first, a lock) shows here, mapped, while the deal stays open.
 * Cancel is only offered while nobody has marked a delivery; after that, only an incident.
 */
function TradeDealDetail({ deal: d, onBack }: { deal: WpTradeDeal; onBack: () => void }) {
  const t = useTranslations("wigglypop")
  const [dialog, setDialog] = useState<TradeDialog>(null)
  const action = useTradeAction()
  const tr = d.trade
  const todo = tradeTodo(t, d)
  const who = d.counterpart.name
  const owner = d.side === "owner"
  const listed = d.listing?.mons[0]
  const primary: WpTradeAction[] = ["accept", "markDelivered", "confirmReceipt", "resolveComplete"]
  const quiet: WpTradeAction[] = ["reject", "withdraw", "cancelTrade"]

  const run = (a: WpTradeAction) => {
    if (a === "accept") action.mutate({ id: tr.id, verb: "accept" })
    else if (a === "reject") action.mutate({ id: tr.id, verb: "reject" })
    else if (a === "markDelivered") action.mutate({ id: tr.id, verb: "delivered" })
    // Confirming closes the swap for good: it always asks first.
    else if (a === "confirmReceipt") setDialog("confirm")
    else if (a === "withdraw" || a === "cancelTrade") setDialog("cancel")
    else if (a === "openIncident") setDialog({ type: "incident" })
    else setDialog({ type: "resolve", resolution: a === "resolveComplete" ? "liberar" : "devolver" })
  }
  const verbOf = (a: WpTradeAction) =>
    a === "accept" ? "accept" : a === "reject" ? "reject" : a === "markDelivered" ? "delivered" : a === "confirmReceipt" ? "confirm" : null
  const label = (a: WpTradeAction) => t(`deals.act.trade.${a}`)

  const labels = [
    { label: t("deals.tradeStep.proposal"), sub: owner ? t("deals.tradeStepSub.proposalIn", { who }) : t("deals.tradeStepSub.proposalOut") },
    { label: t("deals.tradeStep.agreed"), sub: t("deals.tradeStepSub.agreed") },
    { label: t("deals.tradeStep.swap"), sub: t("deals.tradeStepSub.swap") },
  ]
  const showHandover = d.state === "acordado" || d.state === "revision" || d.state === "completado"
  const other = { ...d.counterpart, role: owner ? t("deals.role.proposer") : t("deals.role.owner") }
  const mineName = d.side === "admin" ? tr.owner.username : t("deals.handover.you")
  const theirName = d.side === "admin" ? tr.proposer.username : who
  const mineSide = d.side === "admin" ? { delivered: !!tr.ownerDeliveredAt, confirmed: !!tr.ownerConfirmedAt } : d.mine
  const theirSide = d.side === "admin" ? { delivered: !!tr.proposerDeliveredAt, confirmed: !!tr.proposerConfirmedAt } : d.theirs

  return (
    <div className="wp-tr-in">
      <NegHead deal={d} onBack={onBack} sub={t("deals.updated", { ago: timeAgo(tr.createdAt) })} />

      <div className={cn("wp-todo", todo.cls)}>
        <h3>{todo.title}</h3>
        <p>{todo.body}</p>
        {d.actions.length > 0 && (
          <div className="wp-acts">
            {d.actions.map((a) => {
              const verb = verbOf(a)
              return (
                <Button
                  key={a}
                  variant={primary.includes(a) ? "accent" : quiet.includes(a) ? "bad" : "neutral"}
                  size={primary.includes(a) ? "lg" : "md"}
                  disabled={action.isPending}
                  loading={action.isPending && !!verb && action.variables?.verb === verb}
                  className={quiet.includes(a) ? "wp-ghost" : undefined}
                  onClick={() => run(a)}
                >
                  {TRADE_ICON[a] && <Icon name={TRADE_ICON[a]!} size={16} />}
                  {label(a)}
                </Button>
              )
            })}
          </div>
        )}
      </div>

      {action.isError && (
        <div className="wp-note wp-bad" role="alert">
          <Icon name="alert" size={18} className="wp-i" />
          <span>{t(wpErrorKey(action.error))}</span>
        </div>
      )}

      {tr.incident && (
        <div className="wp-note wp-bad">
          <Icon name="flag" size={18} className="wp-i" />
          <span>
            <b>{t(`incident.reason.${tr.incident.reason}`)}.</b> {tr.incident.text}
            {tr.incident.resolution && (
              <>
                {" "}
                <b>{t(`deals.resolvedTrade.${tr.incident.resolution}`)}</b>
              </>
            )}
          </span>
        </div>
      )}

      <div className="wp-panel wp-pad">
        <div className="wp-swap">
          <SwapSide
            mon={tr.offered}
            kicker={owner ? t("deals.swapOffers", { who }) : d.side === "admin" ? t("deals.swapOffers", { who: tr.proposer.username }) : t("deals.swapYouOffer")}
            wall={
              <SpriteStage mon={tr.offered} className="wp-thumb wp-lg">
                <Sprite mon={tr.offered} className="wp-spr" />
              </SpriteStage>
            }
          />
          <Icon name="swap" size={22} />
          <SwapSide
            mon={listed}
            kicker={owner ? t("deals.swapYourListing") : t("deals.swapListingOf", { who: d.side === "admin" ? tr.owner.username : who })}
            wall={d.listing ? <ListingWall listing={dealArt(d)} className="wp-thumb wp-lg" /> : <span className="wp-thumb wp-lg" />}
          />
        </div>
      </div>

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
                <b>{labels[i].label}</b>
                <small>{labels[i].sub}</small>
              </span>
            </div>
          ))}
        </div>
      </div>

      {showHandover && (
        <div className="wp-two">
          {[
            { name: mineName, side: mineSide },
            { name: theirName, side: theirSide },
          ].map((p, i) => (
            <div key={i} className="wp-panel wp-pad wp-col" style={{ gap: 8 }}>
              <h3 className="wp-hd" style={{ fontSize: 16 }}>
                {p.name}
              </h3>
              <div className="wp-sum">
                <div className="wp-ln">
                  <span>{t("deals.handover.delivery")}</span>
                  <span className={cn("wp-chip", p.side.delivered && "wp-ok")}>
                    {p.side.delivered ? t("deals.handover.done") : t("deals.handover.pending")}
                  </span>
                </div>
                <div className="wp-ln">
                  <span>{t("deals.handover.receipt")}</span>
                  <span className={cn("wp-chip", p.side.confirmed && "wp-ok")}>
                    {p.side.confirmed ? t("deals.handover.confirmed") : t("deals.handover.pending")}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="wp-two">
        {d.state === "acordado" || d.state === "pendiente" ? (
          <div className="wp-note">
            <Icon name="handshake" size={18} className="wp-i" />
            <span>{t("deals.how.trade")}</span>
          </div>
        ) : (
          <span />
        )}
        {d.side !== "admin" && <NegOther role={other.role} other={other} onAsk={() => setDialog("ask")} />}
      </div>

      {dialog === "ask" && (
        <AskSellerModal other={{ uuid: other.uuid, username: other.name }} listing={d.listing ?? undefined} onClose={() => setDialog(null)} />
      )}
      {typeof dialog === "object" && dialog?.type === "incident" && (
        <IncidentModal trade={tr} initialReason="otro" onClose={() => setDialog(null)} />
      )}
      {typeof dialog === "object" && dialog?.type === "resolve" && (
        <ResolveModal trade={tr} tradeResolution={dialog.resolution} onClose={() => setDialog(null)} />
      )}
      {dialog === "confirm" && (
        <Modal label={t("deals.confirmTrade.title")} onClose={() => setDialog(null)}>
          <ModalHead title={t("deals.confirmTrade.title")} onClose={() => setDialog(null)} />
          <div className="wp-dlg-body">
            <p>{t("deals.confirmTrade.body", { who, mon: owner ? tr.offered.name : (listed?.name ?? tr.listingTitle) })}</p>
            <p className="wp-muted">{t("deals.confirmTrade.final")}</p>
            {action.isError && (
              <div className="wp-note wp-bad" role="alert">
                <Icon name="alert" size={18} className="wp-i" />
                <span>{t(wpErrorKey(action.error))}</span>
              </div>
            )}
          </div>
          <div className="wp-dlg-foot">
            <Button variant="neutral" onClick={() => setDialog(null)}>
              {t("deals.confirmReceipt.notYet")}
            </Button>
            <Button
              variant="accent"
              loading={action.isPending}
              onClick={() => action.mutate({ id: tr.id, verb: "confirm" }, { onSuccess: () => setDialog(null) })}
            >
              {t("deals.confirmTrade.cta")}
            </Button>
          </div>
        </Modal>
      )}
      {dialog === "cancel" && (
        <Modal label={t("deals.cancelTradeTitle")} onClose={() => setDialog(null)}>
          <ModalHead title={t("deals.cancelTradeTitle")} onClose={() => setDialog(null)} />
          <div className="wp-dlg-body">
            <p className="wp-muted">{d.state === "pendiente" ? t("deals.cancelTradePendingBody", { who }) : t("deals.cancelTradeBody", { who })}</p>
            {action.isError && (
              <div className="wp-note wp-bad" role="alert">
                <Icon name="alert" size={18} className="wp-i" />
                <span>{t(wpErrorKey(action.error))}</span>
              </div>
            )}
          </div>
          <div className="wp-dlg-foot">
            <Button variant="neutral" onClick={() => setDialog(null)}>
              {t("deals.keepDeal")}
            </Button>
            <Button
              variant="accent"
              loading={action.isPending}
              onClick={() => action.mutate({ id: tr.id, verb: "cancel" }, { onSuccess: () => setDialog(null) })}
            >
              {d.state === "pendiente" ? t("deals.act.trade.withdraw") : t("deals.act.trade.cancelTrade")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}

/** One deal of any kind: an order (three-step escrow line), an offer, an auction bid or a trade. */
export function DealDetail({ deal, onBack }: { deal: WpAnyDeal; onBack: () => void }) {
  if (isOrderDeal(deal)) return <OrderDealDetail deal={deal} onBack={onBack} />
  if (isTradeDeal(deal)) return <TradeDealDetail deal={deal} onBack={onBack} />
  if (deal.kind === "puja") return <BidDealDetail deal={deal} onBack={onBack} />
  return <OfferDealDetail deal={deal} onBack={onBack} />
}
