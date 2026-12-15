"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpFormat } from "../../_types/market.types"
import { FORMAT_HINT_KEY, FORMAT_ICON, FORMAT_LABEL_KEY, fmt } from "../../_utils/format"
import { goodPrice, protection } from "../../_utils/pricing"
import { wpErrorKey } from "../../_utils/errors"
import { useConfig, useCreateListing, useWpUuid } from "../../_hooks/queries"
import type { PcSlotMon } from "../../_hooks/usePcMons"
import { Button, Icon, Sprite, SpriteStage } from "../ui"
import { FormError, MoneyField, PublishBar, Summary, useAttemptKey } from "./parts"

/** Lote title bounds; the API enforces the same 3-60 and answers 400 outside them. */
export const LOT_TITLE_MIN = 3
export const LOT_TITLE_MAX = 60

export interface LotDone {
  name: string
  sub: string
  id: number | null
}

/**
 * The listing form for 2 or more picked Pokémon: one Lote. A title, one total price and the
 * formats the server allows for a lot (`config.lotFormats`: Precio fijo and Mejor oferta).
 * Each member is verified against the live PC by the server when it creates the listing, and
 * all of them are locked together or the lot is not published at all.
 */
export function LotForm({
  picks,
  onRemove,
  onBack,
  onDone,
}: {
  picks: PcSlotMon[]
  /** Take one Pokémon out of the lot (back to a single listing at one). */
  onRemove: (m: PcSlotMon) => void
  onBack: () => void
  onDone: (done: LotDone) => void
}) {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const { data: cfg } = useConfig()
  const create = useCreateListing()
  const attempt = useAttemptKey()

  const sum = picks.reduce((acc, m) => acc + m.value, 0)
  const formats = (cfg?.lotFormats ?? []).filter((f): f is WpFormat => f === "fixed" || f === "offer")
  const [format, setFormat] = useState<WpFormat>("fixed")
  const [title, setTitle] = useState("")
  const [price, setPrice] = useState(String(sum))
  const [note, setNote] = useState("")

  /** Any edit clears a refused publish and starts a new attempt (new body, new key). */
  const edit = <T,>(setter: (v: T) => void) => (v: T) => {
    if (create.isError) create.reset()
    attempt.renew()
    setter(v)
  }

  const amount = parseInt(price, 10) || 0
  const name = title.trim()
  const titleOk = name.length >= LOT_TITLE_MIN && name.length <= LOT_TITLE_MAX
  const ready = !!uuid && titleOk && amount > 0 && formats.includes(format)
  const why = !titleOk ? t("vender.lot.why.title", { min: LOT_TITLE_MIN }) : !amount ? t("vender.lot.why.price") : ""

  const verdict = (() => {
    if (!cfg || !amount) return null
    const g = goodPrice(amount, sum, cfg.goodPricePct)
    if (!g) return null
    if (g.good) return { tone: "wp-ok", key: "vender.verdictGood" }
    return g.pct > 15 ? { tone: "wp-mid", key: "vender.verdictAbove" } : { tone: "wp-ok", key: "vender.verdictInline" }
  })()

  function publish() {
    if (!ready || !uuid) return
    const body = {
      sellerUuid: uuid,
      kind: "bundle",
      format,
      title: name,
      note: note.trim() || undefined,
      price: amount,
      escrow: true,
      mons: picks.map((m) => ({
        pokemonKey: m.pokemonKey,
        sourceBox: m.box,
        sourceIndex: m.index,
        dex: m.dex,
        species: m.species,
        form: m.form,
        palette: m.palette,
        name: m.name,
        level: m.level,
        nature: m.nature,
        ability: m.ability,
        gender: m.gender,
        heldItem: m.heldItem,
        ivs: m.ivs,
        evs: m.evs,
        stats: m.stats,
        moves: m.moves,
      })),
    }
    create.mutate(
      { body, idempotencyKey: attempt.get() },
      {
        onSuccess: (raw: any) => {
          attempt.renew()
          onDone({
            name,
            id: typeof raw?.id === "number" ? raw.id : null,
            sub: `${t("vender.lot.doneSub", { count: picks.length })} ${t(FORMAT_LABEL_KEY[format])} · ₽${fmt(amount)}`,
          })
        },
      },
    )
  }

  const fee = cfg ? protection(amount, cfg.feeRate) : 0
  const error = create.isError ? t(wpErrorKey(create.error)) : null

  return (
    <>
      <button type="button" className="wp-btn wp-ghost wp-sm wp-vd-back" style={{ alignSelf: "flex-start" }} onClick={onBack}>
        <Icon name="arrowL" size={14} />
        {t("vender.back")}
      </button>

      <div className="wp-field">
        <span className="wp-lab">{t("vender.lot.membersLabel", { count: picks.length })}</span>
        <div className="wp-col" style={{ gap: 6 }}>
          {picks.map((m) => (
            <div key={`${m.box}:${m.index}`} className="wp-lrow">
              <SpriteStage mon={m} className="wp-thumb">
                <Sprite mon={m} className="wp-spr" />
              </SpriteStage>
              <div className="wp-col wp-grow" style={{ gap: 0, minWidth: 0 }}>
                <b className="wp-trunc">{m.name}</b>
                <span className="wp-muted" style={{ fontSize: 12.5 }}>
                  {t("common.levelIvPercent", { level: m.level, pct: m.ivPct })}
                </span>
              </div>
              <Button variant="ghost" size="sm" iconOnly aria-label={t("vender.lot.remove", { name: m.name })} onClick={() => onRemove(m)}>
                <Icon name="x" size={15} />
              </Button>
            </div>
          ))}
        </div>
        <span className="wp-row" style={{ gap: 5, fontSize: 12.5, fontWeight: 600 }}>
          <Icon name="shieldCheck" size={13} />
          {t("vender.lot.trust")}
        </span>
      </div>

      <label className="wp-field">
        <span className="wp-lab">{t("vender.lot.nameLabel")}</span>
        <input
          className="wp-inp"
          value={title}
          maxLength={LOT_TITLE_MAX}
          placeholder={t("vender.lot.namePlaceholder")}
          onChange={(e) => edit(setTitle)(e.target.value)}
        />
        <span className="wp-faint" style={{ fontSize: 12 }}>
          {t("vender.lot.nameCount", { count: name.length, min: LOT_TITLE_MIN, max: LOT_TITLE_MAX })}
        </span>
      </label>

      <div className="wp-field">
        <span className="wp-lab">{t("vender.formatLabel")}</span>
        <div className="wp-fmt">
          {formats.map((f) => (
            <button
              key={f}
              type="button"
              className={cn(format === f && "wp-on")}
              aria-pressed={format === f}
              onClick={() => edit(setFormat)(f)}
            >
              <b>
                <Icon name={FORMAT_ICON[f]} size={15} />
                {t(FORMAT_LABEL_KEY[f])}
              </b>
              <small>{t(FORMAT_HINT_KEY[f])}</small>
            </button>
          ))}
        </div>
        <span className="wp-faint" style={{ fontSize: 12 }}>
          {t("vender.lot.formatsNote")}
        </span>
      </div>

      <MoneyField label={t("vender.lot.priceLabel")} value={price} onChange={edit(setPrice)} />
      <div className="wp-row wp-wrap" style={{ gap: "4px 8px" }}>
        <span className="wp-muted" style={{ fontSize: 13, fontWeight: 600 }}>
          {t("vender.lot.valueLot", { price: fmt(sum) })}
        </span>
        <Button variant="ghost" size="sm" onClick={() => edit(setPrice)(String(sum))}>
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

      {amount > 0 && cfg && (
        <Summary label={t("vender.sumGet")} collect={amount} pay={amount + fee} feePct={fmt(cfg.feeRate * 100)} />
      )}

      {error && <FormError>{error}</FormError>}
      <PublishBar
        label={t("vender.lot.publish")}
        busy={create.isPending}
        disabled={!ready || create.isPending}
        why={why}
        onPublish={publish}
      />
    </>
  )
}
