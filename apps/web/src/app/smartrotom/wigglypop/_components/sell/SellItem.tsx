"use client"

import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { WigglypopService } from "@/services/api/smartrotom/wigglypopService"
import { fmt } from "../../_utils/format"
import { goodPrice, protection } from "../../_utils/pricing"
import { wpErrorKey } from "../../_utils/errors"
import { typeTcClass } from "../../_utils/typeColors"
import { useConfig, useCreateListing, useWpUuid } from "../../_hooks/queries"
import { Button, Icon } from "../ui"
import { FormError, MoneyField, PublishBar, PublishedPanel, Summary, useAttemptKey } from "./parts"

interface CatalogItem {
  id: string
  name: string
  category: string
  refPrice: number
}

/**
 * Sell an item: the catalogue on the left, the listing on the right.
 *
 * The honest half of the market. The game server can give items but cannot read a bag or
 * take them back, so the seller DECLARES what they sell from a catalogue we own and the
 * form says so («Se publica como declarado»): no verified-ownership claim, the buyer's
 * payment waits in escrow until they confirm they have it. Items sell at a fixed price;
 * the server rejects a catalogue id it does not know.
 */
export function SellItem({
  step,
  onStep,
  head,
}: {
  step: "pick" | "form"
  onStep: (next: "pick" | "form") => void
  head: ReactNode
}) {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const { data: cfg } = useConfig()
  const create = useCreateListing()
  const attempt = useAttemptKey()

  const [picked, setPicked] = useState<CatalogItem | null>(null)
  const [qty, setQty] = useState(1)
  const [price, setPrice] = useState("")
  const [search, setSearch] = useState("")
  const [note, setNote] = useState("")
  const [done, setDone] = useState<{ name: string; sub: string; id: number | null } | null>(null)

  const catalog = useQuery({
    queryKey: ["wigglypop", "item-catalog"],
    queryFn: async () => {
      const res = await WigglypopService.getItemCatalog<CatalogItem[]>()
      if (!res.success || !res.data) throw new Error(res.userMessage ?? "catalog")
      return res.data
    },
    staleTime: 30 * 60_000,
  })
  const results = (catalog.data ?? []).filter((it) => it.name.toLowerCase().includes(search.trim().toLowerCase()))

  const edit = <T,>(setter: (v: T) => void) => (v: T) => {
    if (create.isError) create.reset()
    attempt.renew()
    setter(v)
  }

  const unit = parseInt(price, 10) || 0
  const total = unit * qty
  const ready = !!picked && !!uuid && unit > 0 && qty >= 1
  const why = !picked ? t("vender.why.pick") : !unit ? t("vender.why.price") : ""

  const verdict = (() => {
    if (!picked || !cfg || !unit) return null
    const g = goodPrice(unit, picked.refPrice, cfg.goodPricePct)
    if (!g) return null
    if (g.good) return { tone: "wp-ok", key: "vender.verdictGood" }
    return g.pct > 15 ? { tone: "wp-mid", key: "vender.verdictAbove" } : { tone: "wp-ok", key: "vender.verdictInline" }
  })()

  function publish() {
    if (!picked || !ready || !uuid) return
    create.mutate(
      {
        body: {
          sellerUuid: uuid,
          kind: "item",
          format: "fixed",
          title: picked.name,
          note: note.trim() || undefined,
          price: total,
          escrow: true,
          item: { itemId: picked.id, itemName: picked.name, category: picked.category, qty, unitPrice: unit },
        },
        idempotencyKey: attempt.get(),
      },
      {
        onSuccess: (raw: any) => {
          attempt.renew()
          setDone({
            name: `${qty}× ${picked.name}`,
            id: typeof raw?.id === "number" ? raw.id : null,
            sub: `${t("status.format.fixed.label")} · ₽${fmt(unit)}`,
          })
        },
      },
    )
  }

  const reset = () => {
    setDone(null)
    setPicked(null)
    setNote("")
    onStep("pick")
  }

  const left = (
    <>
      <label className="wp-search" style={{ margin: 0, maxWidth: 420, flex: "none" }}>
        <Icon name="search" size={16} />
        <input
          type="search"
          placeholder={t("vender.itemSearch")}
          aria-label={t("vender.itemSearchAria")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {catalog.isLoading ? (
        <div className="wp-cat" role="status" aria-busy="true">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="wp-sk" style={{ height: 92, borderRadius: 14 }} />
          ))}
        </div>
      ) : catalog.isError ? (
        <div className="wp-empty wp-bad" role="alert">
          <span className="wp-ring">
            <Icon name="alert" size={30} />
          </span>
          <h3>{t("vender.itemCatalogError")}</h3>
          <Button variant="accent" onClick={() => void catalog.refetch()}>
            {t("vender.retry")}
          </Button>
        </div>
      ) : results.length === 0 ? (
        <p className="wp-muted">{t("vender.itemNoMatch")}</p>
      ) : (
        <div className="wp-cat">
          {results.map((it) => (
            <button
              key={it.id}
              type="button"
              className={cn(picked?.id === it.id && "wp-on")}
              aria-pressed={picked?.id === it.id}
              onClick={() => {
                edit(setPicked)(it)
                setPrice(String(it.refPrice))
                setQty(1)
              }}
            >
              <Icon name="package" size={26} />
              <span>{it.name}</span>
              <small>~₽{fmt(it.refPrice)}</small>
            </button>
          ))}
        </div>
      )}
      <div className="wp-note">
        <Icon name="info" size={18} className="wp-i" />
        <span>{t("vender.itemNote")}</span>
      </div>
    </>
  )

  let form: ReactNode
  if (done) {
    form = <PublishedPanel name={done.name} sub={done.sub} listingId={done.id} onMore={reset} />
  } else if (!picked) {
    form = (
      <div className="wp-empty">
        <span className="wp-ring">
          <Icon name="tag" size={30} />
        </span>
        <h3>{t("vender.guideTitle")}</h3>
        <p>{t("vender.guideBodyItem")}</p>
      </div>
    )
  } else {
    form = (
      <>
        <button type="button" className="wp-btn wp-ghost wp-sm wp-vd-back" style={{ alignSelf: "flex-start" }} onClick={() => onStep("pick")}>
          <Icon name="arrowL" size={14} />
          {t("vender.back")}
        </button>

        <div className="wp-preview">
          <span className={cn("wp-twall wp-thumb wp-lg", typeTcClass("item"))}>
            <Icon name="package" size={34} className="relative z-[1]" />
          </span>
          <div className="wp-col wp-grow" style={{ gap: 2 }}>
            <b className="wp-trunc" style={{ fontSize: 16 }}>
              {picked.name} ×{qty}
            </b>
            <span className="wp-muted" style={{ fontSize: 12.5 }}>
              {picked.category}
            </span>
            <span className="wp-row" style={{ gap: 5, fontSize: 12.5, fontWeight: 600 }}>
              <Icon name="info" size={13} />
              {t("vender.trustItem")}
            </span>
          </div>
        </div>

        <div className="wp-field">
          <span className="wp-lab">{t("vender.qty")}</span>
          <div className="wp-stepper" style={{ alignSelf: "flex-start" }}>
            <Button variant="ghost" size="sm" iconOnly aria-label={t("vender.qtyDecAria")} disabled={qty <= 1} onClick={() => edit(setQty)(Math.max(1, qty - 1))}>
              <Icon name="minus" size={16} />
            </Button>
            <b>{qty}</b>
            <Button variant="ghost" size="sm" iconOnly aria-label={t("vender.qtyIncAria")} disabled={qty >= 64} onClick={() => edit(setQty)(Math.min(64, qty + 1))}>
              <Icon name="plus" size={16} />
            </Button>
          </div>
        </div>

        <div className="wp-field">
          <span className="wp-lab">{t("vender.formatLabel")}</span>
          <div className="wp-fmt">
            <button type="button" className="wp-on" aria-pressed="true">
              <b>
                <Icon name="cart" size={15} />
                {t("status.format.fixed.label")}
              </b>
              <small>{t("status.format.fixed.hint")}</small>
            </button>
            {(["auction", "offer", "trade"] as const).map((f) => (
              <button key={f} type="button" disabled>
                <b>
                  <Icon name={f === "auction" ? "gavel" : f === "offer" ? "handshake" : "swap"} size={15} />
                  {t(`status.format.${f}.label`)}
                </b>
                <small>{t("vender.formatsDisabledItem")}</small>
              </button>
            ))}
          </div>
        </div>

        <MoneyField label={t("vender.unitPrice")} value={price} onChange={edit(setPrice)} />
        <div className="wp-row wp-wrap" style={{ gap: "4px 8px" }}>
          <span className="wp-muted" style={{ fontSize: 13, fontWeight: 600 }}>
            {t("vender.valueItem", { price: fmt(picked.refPrice) })}
          </span>
          <Button variant="ghost" size="sm" onClick={() => edit(setPrice)(String(picked.refPrice))}>
            {t("vender.useValue")}
          </Button>
        </div>
        {verdict && <div className={cn("wp-verdict", verdict.tone)}>{t(verdict.key)}</div>}

        <label className="wp-field">
          <span className="wp-lab">{t("vender.note")}</span>
          <textarea
            className="wp-inp"
            maxLength={300}
            placeholder={t("vender.notePlaceholder")}
            value={note}
            onChange={(e) => edit(setNote)(e.target.value)}
          />
        </label>

        {unit > 0 && cfg && (
          <Summary
            label={t("vender.sumGet")}
            collect={total}
            pay={total + protection(total, cfg.feeRate)}
            feePct={fmt(cfg.feeRate * 100)}
          />
        )}

        {create.isError && <FormError>{t(wpErrorKey(create.error))}</FormError>}
        <PublishBar
          label={t("vender.publish")}
          busy={create.isPending}
          disabled={!ready || create.isPending}
          why={why}
          onPublish={publish}
        />
      </>
    )
  }

  return (
    <>
      <div className="wp-vd-pick">
        {head}
        {left}
        <div className="wp-vd-next">
          <Button variant="accent" size="lg" className="wp-block" disabled={!picked} onClick={() => onStep("form")}>
            {t("vender.next")}
          </Button>
        </div>
      </div>
      <div className="wp-vd-form">{form}</div>
    </>
  )
}
