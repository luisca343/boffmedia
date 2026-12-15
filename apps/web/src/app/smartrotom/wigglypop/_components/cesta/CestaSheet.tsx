"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { useCartStore } from "../../_stores/cartStore"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { afterPay, cestaTotals, payableLines, resolveCesta } from "../../_utils/cesta"
import { wpErrorKey } from "../../_utils/errors"
import { fmt } from "../../_utils/format"
import { useBalance, useConfig, useCreateOrder, useListings, useWpUuid } from "../../_hooks/queries"
import { ListingWall } from "../ListingCard"
import { useLoginPrompt } from "../modals/LoginPromptModal"
import { Button, Icon } from "../ui"
import { WP_SCOPE } from "../ui/Modal"

const MAX_IDS = 50

/**
 * The Cesta: a slide-over opened by `?cesta=1` (the nav icon, «Añadir a la cesta»). Several
 * fixed-price lines, one payment, one escrow hold; each seller still collects on its own
 * delivery.
 *
 * The cart is client-side (localStorage), so every line is a snapshot. On open the lines
 * are read again by id (`ids[]` also returns sold, paused and cancelled rows) and marked:
 * a gone line is never charged and leaves with one click. «Pagar» reads them once more
 * before charging; if anything moved since the screen was drawn it stops and shows the
 * new state instead of paying a different amount than the one the player saw. One POST per
 * attempt, with an `Idempotency-Key` that only changes when the payload does; only the
 * paid lines leave the cart.
 */
export function CestaSheet({ onClose }: { onClose: () => void }) {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const uuid = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)

  const cart = useCartStore((s) => s.lines)
  const setQty = useCartStore((s) => s.setQty)
  const remove = useCartStore((s) => s.remove)
  const removeMany = useCartStore((s) => s.removeMany)

  // The ids are fixed for this open: removing a line must not turn the check into a new query.
  const [ids] = useState(() => cart.map((l) => l.listing.id).sort((a, b) => a - b).slice(0, MAX_IDS))
  const live = useListings({ ids, limit: Math.max(1, ids.length) }, { enabled: ids.length > 0, fresh: true })
  const { data: config } = useConfig()
  const { data: balance } = useBalance()
  const createOrder = useCreateOrder({ toastErrors: false })

  const [busy, setBusy] = useState(false)
  const [changed, setChanged] = useState(false)
  const [checkFailed, setCheckFailed] = useState(false)
  const [done, setDone] = useState<{ id: number; code: string; total: number; left: number } | null>(null)
  const keyRef = useRef<{ sig: string; key: string } | null>(null)

  const checking = ids.length > 0 && (live.isLoading || (live.isFetching && !live.data))
  const lines = useMemo(() => resolveCesta(cart, live.data?.items), [cart, live.data])
  const feeRate = config?.feeRate ?? 0
  const totals = cestaTotals(lines, feeRate)
  const short = balance !== undefined && totals.total > balance
  const feePct = config ? Math.round(config.feeRate * 1000) / 10 : null
  const unreadable = ids.length > 0 && live.isError

  async function pay() {
    if (!uuid) return ask()
    setBusy(true)
    setChanged(false)
    setCheckFailed(false)
    const fresh = await live.refetch()
    const items = fresh.data?.items
    if (!items) {
      setBusy(false)
      setCheckFailed(true)
      return
    }
    const resolved = resolveCesta(useCartStore.getState().lines, items)
    const next = cestaTotals(resolved, feeRate)
    // Something moved between the screen and the click: show the new state, charge nothing.
    if (next.total !== totals.total || next.gone !== totals.gone) {
      setBusy(false)
      setChanged(true)
      return
    }
    const payload = payableLines(resolved)
    const sig = JSON.stringify(payload)
    if (keyRef.current?.sig !== sig) keyRef.current = { sig, key: crypto.randomUUID() }
    createOrder.mutate(
      { lines: payload, idempotencyKey: keyRef.current.key },
      {
        onSuccess: (raw: any) => {
          const left = afterPay(useCartStore.getState().lines, payload)
          removeMany(payload.map((p) => String(p.listingId)))
          setDone({ id: raw?.id, code: raw?.code ?? "—", total: raw?.total ?? next.total, left: left.length })
        },
        onSettled: () => setBusy(false),
      },
    )
  }

  const goTratos = () => {
    onClose()
    if (done) router.push(`${MARKET_PATH}/tratos?trato=${done.id}`)
  }

  return (
    <ModalShell
      onClose={onClose}
      label={t("cesta.title")}
      scope={WP_SCOPE}
      scrimClassName="z-[80] flex justify-end bg-wp-scrim/40 backdrop-blur-[5px] animate-wp-fade motion-reduce:animate-none"
      className="wp-drawer"
    >
      <div className="wp-dlg-head">
        <h2 className="wp-grow">{t("cesta.title")}</h2>
        <button type="button" className="wp-ibtn wp-sm" aria-label={t("cesta.closeAria")} onClick={onClose}>
          <Icon name="x" size={18} />
        </button>
      </div>

      {done ? (
        <div className="wp-empty" style={{ flex: 1 }}>
          <span className="wp-done-mark">
            <Icon name="check" size={34} stroke={2.5} />
          </span>
          <h3>{t("cesta.doneTitle")}</h3>
          <p>{t("cesta.doneBody", { total: fmt(done.total) })}</p>
          <span className="wp-chip">{done.code}</span>
          {done.left > 0 && <p>{t("cesta.doneLeft", { count: done.left })}</p>}
          <Button variant="accent" onClick={goTratos}>
            {t("cesta.doneCta")}
          </Button>
        </div>
      ) : checking ? (
        <div className="wp-dlg-body" aria-busy="true" role="status" style={{ flex: 1 }}>
          <div className="wp-row wp-muted" style={{ fontWeight: 600 }}>
            <span className="wp-spin" />
            {t("cesta.checking")}
          </div>
          {ids.slice(0, 3).map((id) => (
            <div key={id} className="wp-sk" style={{ height: 70, borderRadius: 14 }} />
          ))}
        </div>
      ) : unreadable ? (
        <div className="wp-empty wp-bad" role="alert" style={{ flex: 1 }}>
          <span className="wp-ring">
            <Icon name="alert" size={30} />
          </span>
          <h3>{t("cesta.errorTitle")}</h3>
          <p>{t("cesta.errorBody")}</p>
          <Button variant="accent" onClick={() => void live.refetch()}>
            {t("mercado.retry")}
          </Button>
        </div>
      ) : lines.length === 0 ? (
        <div className="wp-empty" style={{ flex: 1 }}>
          <span className="wp-ring">
            <Icon name="basket" size={30} />
          </span>
          <h3>{t("cesta.emptyTitle")}</h3>
          <p>{t("cesta.emptyBody")}</p>
          <Button variant="accent" onClick={onClose}>
            {t("cesta.emptyCta")}
          </Button>
        </div>
      ) : (
        <>
          <div className="wp-dlg-body" style={{ flex: 1 }}>
            <span className="wp-muted" style={{ fontWeight: 600 }}>
              {t("cesta.head", { count: totals.count, sellers: totals.sellers })}
            </span>
            {totals.gone > 0 && (
              <div className="wp-note wp-warn" role="status">
                <Icon name="alert" size={18} className="wp-i" />
                <span>{t("cesta.goneNote", { count: totals.gone })}</span>
              </div>
            )}
            {changed && (
              <div className="wp-note wp-warn" role="status">
                <Icon name="info" size={18} className="wp-i" />
                <span>{t("cesta.changedNote")}</span>
              </div>
            )}
            {lines.map((l) => {
              const mon = l.listing.mons[0]
              const item = l.listing.items[0]
              const name = mon ? mon.name : (item?.name ?? l.listing.title)
              const isItem = l.listing.kind === "item"
              return (
                <div key={l.key} className={l.available ? "wp-lrow" : "wp-lrow wp-gone"}>
                  <ListingWall listing={l.listing} className="wp-thumb" />
                  <div className="wp-col wp-grow" style={{ gap: 1 }}>
                    <b className="wp-trunc">{name}</b>
                    <span className="wp-muted wp-trunc" style={{ fontSize: 12.5 }}>
                      {l.available
                        ? `${l.listing.seller.username} · ${
                            isItem ? t("cesta.perUnit", { price: fmt(l.unit) }) : mon ? t("specs.levelChip", { level: mon.level }) : ""
                          }`
                        : t(`cesta.gone.${l.reason}`)}
                    </span>
                    {isItem && l.available && item && (
                      <div className="wp-stepper" style={{ alignSelf: "flex-start", marginTop: 4 }}>
                        <button
                          type="button"
                          className="wp-ibtn wp-sm"
                          aria-label={t("common.decrease")}
                          disabled={l.qty <= 1}
                          onClick={() => setQty(l.key, l.qty - 1)}
                        >
                          <Icon name="minus" size={16} />
                        </button>
                        <b className="wp-num">{l.qty}</b>
                        <button
                          type="button"
                          className="wp-ibtn wp-sm"
                          aria-label={t("common.increase")}
                          disabled={l.qty >= item.qty}
                          onClick={() => setQty(l.key, l.qty + 1)}
                        >
                          <Icon name="plus" size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="wp-col" style={{ alignItems: "flex-end", gap: 2 }}>
                    {l.available ? (
                      <span className="wp-price wp-num">
                        <span className="wp-rub">₽</span>
                        {fmt(l.total)}
                      </span>
                    ) : (
                      <span className="wp-chip">{t("cesta.goneChip")}</span>
                    )}
                    <button
                      type="button"
                      className="wp-ibtn wp-sm"
                      aria-label={t("cesta.removeAria", { name })}
                      onClick={() => remove(l.key)}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="wp-col wp-drawer-foot">
            <div className="wp-sum">
              <div className="wp-ln">
                <span>{t("cesta.subtotal")}</span>
                <b className="wp-num">₽{fmt(totals.subtotal)}</b>
              </div>
              <div className="wp-ln">
                <span>{feePct === null ? t("buy.protection") : t("buy.protectionPct", { pct: feePct })}</span>
                <b className="wp-num">₽{fmt(totals.fee)}</b>
              </div>
              <div className="wp-ln wp-tot">
                <span>{t("common.total")}</span>
                <span className="wp-num">₽{fmt(totals.total)}</span>
              </div>
            </div>
            <div className="wp-wline">
              <span>{t("buy.wallet", { amount: balance === undefined ? "—" : `₽${fmt(balance)}` })}</span>
              {balance !== undefined && totals.count > 0 && (
                <span className={short ? "wp-txt-bad" : "wp-muted"}>
                  {short ? t("buy.missing", { amount: fmt(totals.total - balance) }) : t("buy.remaining", { amount: fmt(balance - totals.total) })}
                </span>
              )}
            </div>
            {createOrder.isError && (
              <div className="wp-note wp-bad" role="alert">
                <Icon name="alert" size={18} className="wp-i" />
                <span>{t(wpErrorKey(createOrder.error))}</span>
              </div>
            )}
            {checkFailed && (
              <div className="wp-note wp-bad" role="alert">
                <Icon name="alert" size={18} className="wp-i" />
                <span>{t("cesta.errorBody")}</span>
              </div>
            )}
            {short && (
              <Link href="/smartrotom/starbank" className="wp-btn wp-block" onClick={onClose}>
                {t("buy.goStarbank")}
              </Link>
            )}
            <Button
              variant="accent"
              size="lg"
              className="wp-block"
              disabled={short || totals.count === 0}
              loading={busy}
              onClick={() => void pay()}
            >
              {short ? t("common.insufficientBalance") : t("cesta.pay", { total: fmt(totals.total) })}
            </Button>
            <span className="wp-faint" style={{ fontSize: 12.5, textAlign: "center" }}>
              {t("cesta.oneDeposit")}
            </span>
          </div>
        </>
      )}
    </ModalShell>
  )
}
