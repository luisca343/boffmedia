"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpListing, WpPuestoTab } from "../../_types/market.types"
import { fmt } from "../../_utils/format"
import { wpErrorKey } from "../../_utils/errors"
import {
  PUESTO_PAGE_SIZE,
  useDeleteListing,
  usePatchListing,
  usePuesto,
  useSeller,
  useWpUuid,
} from "../../_hooks/queries"
import { MARKET_PATH } from "../../_hooks/useMarketUrl"
import { EditPriceModal } from "../EditPriceModal"
import { SellerAva } from "../detail/ListingDetail"
import { useLoginPrompt } from "../modals/LoginPromptModal"
import { Button, Icon, Modal, ModalHead, Stars, toast } from "../ui"
import { PuestoTable } from "./PuestoTable"
import { ReviewsSection } from "./ReviewsSection"

const TABS: WpPuestoTab[] = ["activo", "pausado", "vendido", "todos"]

/**
 * Mi puesto: the seller's own stall. Four numbers on top (what is for sale, what sold this
 * month, what it is all worth, what is still to collect), the listings of ANY status paged
 * on the server, and the reviews received next to them. Pausar / Reanudar / Editar precio /
 * Cancelar act through PATCH and DELETE; Cancelar asks once, because it frees the Pokémon
 * in the PC and the listing is gone.
 */
export function PuestoView() {
  const t = useTranslations("wigglypop")
  const router = useRouter()
  const uuid = useWpUuid()
  const ask = useLoginPrompt((s) => s.ask)
  const [tab, setTab] = useState<WpPuestoTab>("activo")
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<WpListing | null>(null)
  const [cancelling, setCancelling] = useState<WpListing | null>(null)

  const { data, isLoading, isError, refetch } = usePuesto(tab, page)
  const { data: me } = useSeller(uuid)
  const patch = usePatchListing()
  const del = useDeleteListing()

  // Cancelling the last row of a page leaves it empty: step back rather than show "nothing".
  const empty = !!data && data.rows.length === 0
  useEffect(() => {
    if (empty && page > 1) setPage(page - 1)
  }, [empty, page])

  if (!uuid) {
    return (
      <div className="wp-scr">
        <div className="wp-empty">
          <span className="wp-ring">
            <Icon name="lock" size={30} />
          </span>
          <h3>{t("puesto.signInTitle")}</h3>
          <p>{t("puesto.signInBody")}</p>
          <div className="wp-row wp-wrap" style={{ justifyContent: "center" }}>
            <Button variant="accent" onClick={ask}>
              {t("login.signIn")}
            </Button>
            <Button variant="neutral" onClick={() => router.push(MARKET_PATH)}>
              {t("detail.backToMarket")}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  const sell = () => router.push(`${MARKET_PATH}/vender`)
  const fail = (e: unknown) => toast(t(wpErrorKey(e)), "error")
  const setStatus = (L: WpListing, status: "activo" | "pausado") =>
    patch.mutate(
      { id: L.id, patch: { status } },
      {
        onSuccess: () => toast(t(status === "pausado" ? "toast.listingPaused" : "toast.listingResumed"), status === "pausado" ? "info" : "success"),
        onError: fail,
      },
    )
  const confirmCancel = () => {
    if (!cancelling) return
    del.mutate(cancelling.id, {
      onSuccess: () => {
        toast(t("toast.listingCancelled"), "success")
        setCancelling(null)
      },
      onError: (e) => {
        fail(e)
        setCancelling(null)
      },
    })
  }

  const busyId = patch.isPending ? (patch.variables?.id ?? null) : del.isPending ? (del.variables ?? null) : null
  const kpis = data?.kpis
  const total = data?.total ?? 0
  const from = total === 0 ? 0 : (page - 1) * PUESTO_PAGE_SIZE + 1
  const to = Math.min(total, (page - 1) * PUESTO_PAGE_SIZE + (data?.rows.length ?? 0))

  const kpi: Array<[keyof NonNullable<typeof kpis>, string]> = [
    ["enVenta", kpis ? fmt(kpis.enVenta) : "—"],
    ["vendidoMes", kpis ? `₽${fmt(kpis.vendidoMes)}` : "—"],
    ["valoracion", kpis ? `₽${fmt(kpis.valoracion)}` : "—"],
    ["porCobrar", kpis ? `₽${fmt(kpis.porCobrar)}` : "—"],
  ]

  return (
    <div className="wp-scr">
      <div className="wp-scr-in">
        <div className="wp-pagehead">
          <SellerAva seller={{ uuid, username: me?.seller.username ?? "?" }} size="lg" />
          <div className="wp-col wp-grow" style={{ gap: 2, minWidth: 180 }}>
            <h1>{t("puesto.title")}</h1>
            {me && me.seller.rating !== null && (
              <div className="wp-row wp-wrap wp-muted" style={{ gap: "2px 12px", fontWeight: 600 }}>
                <span className="wp-row" style={{ gap: 5 }}>
                  <Stars value={me.seller.rating} size={14} />
                  {t("puesto.reviews.average", { rating: me.seller.rating.toFixed(1) })}
                </span>
                <span>{t("puesto.reviews.count", { count: me.seller.reviews })}</span>
              </div>
            )}
          </div>
          <Button variant="accent" onClick={sell}>
            <Icon name="plus" size={16} />
            {t("puesto.sell")}
          </Button>
        </div>

        <div className="wp-kpis" role="group" aria-label={t("puesto.kpisAria")}>
          {kpi.map(([key, value]) => (
            <div
              key={key}
              className="wp-kpi"
              title={key === "valoracion" || key === "porCobrar" ? t(`puesto.kpiHint.${key}`) : undefined}
            >
              <small>{t(`puesto.kpi.${key}`)}</small>
              <b className="wp-num">{value}</b>
            </div>
          ))}
        </div>

        <div className="wp-split">
          <section className="wp-panel" aria-label={t("puesto.listings")}>
            <div className="wp-row wp-wrap" style={{ padding: "14px 16px", gap: 10 }}>
              <h2 className="wp-hd wp-grow" style={{ fontSize: 18 }}>
                {t("puesto.listings")}
              </h2>
              <div className="wp-seg" role="group" aria-label={t("puesto.tabsAria")}>
                {TABS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={cn(tab === k && "wp-on")}
                    aria-pressed={tab === k}
                    onClick={() => {
                      setTab(k)
                      setPage(1)
                    }}
                  >
                    {t(`puesto.tab.${k}`)}
                    <span className="wp-n">{data ? fmt(data.counts[k]) : "…"}</span>
                  </button>
                ))}
              </div>
            </div>

            {isError && !data ? (
              <div className="wp-empty wp-bad" role="alert" style={{ minHeight: 200 }}>
                <span className="wp-ring">
                  <Icon name="alert" size={30} />
                </span>
                <h3>{t("puesto.errorTitle")}</h3>
                <p>{t("puesto.errorBody")}</p>
                <Button variant="accent" onClick={() => void refetch()}>
                  {t("puesto.retry")}
                </Button>
              </div>
            ) : isLoading || !data ? (
              <div className="wp-col" style={{ gap: 8, padding: "0 16px 16px" }} role="status" aria-busy="true">
                {[1, 2, 3].map((i) => (
                  <span key={i} className="wp-sk" style={{ height: 56 }} />
                ))}
              </div>
            ) : data.rows.length === 0 ? (
              <div className="wp-empty" style={{ minHeight: 200 }}>
                <h3>{t("puesto.empty.title")}</h3>
                <p>{t(`puesto.empty.${tab}`)}</p>
                <Button variant="accent" onClick={sell}>
                  {t("puesto.empty.publish")}
                </Button>
              </div>
            ) : (
              <>
                <PuestoTable
                  rows={data.rows}
                  tab={tab}
                  actions={{
                    onEdit: setEditing,
                    onPause: (L) => setStatus(L, "pausado"),
                    onResume: (L) => setStatus(L, "activo"),
                    onCancel: setCancelling,
                    busyId,
                  }}
                />
                {total > PUESTO_PAGE_SIZE && (
                  <div className="wp-pager">
                    <Button variant="neutral" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                      {t("puesto.prev")}
                    </Button>
                    <span>{t("puesto.pager", { from, to, total })}</span>
                    <Button variant="neutral" size="sm" disabled={to >= total} onClick={() => setPage(page + 1)}>
                      {t("puesto.next")}
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>

          <ReviewsSection uuid={uuid} />
        </div>
      </div>

      {editing && <EditPriceModal listing={editing} onClose={() => setEditing(null)} />}
      {cancelling && (
        <Modal label={t("puesto.cancelTitle")} onClose={() => setCancelling(null)}>
          <ModalHead title={t("puesto.cancelTitle")} onClose={() => setCancelling(null)} />
          <div className="wp-dlg-body">
            <p className="wp-muted">{t("puesto.cancelBody", { name: cancelling.title })}</p>
          </div>
          <div className="wp-dlg-foot">
            <Button variant="neutral" onClick={() => setCancelling(null)}>
              {t("puesto.cancelKeep")}
            </Button>
            <Button variant="accent" loading={del.isPending} onClick={confirmCancel}>
              {t("puesto.cancelConfirm")}
            </Button>
          </div>
        </Modal>
      )}
    </div>
  )
}
