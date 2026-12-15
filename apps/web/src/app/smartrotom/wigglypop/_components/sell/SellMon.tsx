"use client"

import { useMemo, useState, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import type { WpFormat } from "../../_types/market.types"
import { FORMAT_HINT_KEY, FORMAT_ICON, FORMAT_LABEL_KEY, fmt, pct } from "../../_utils/format"
import { goodPrice, protection } from "../../_utils/pricing"
import { wpErrorCode, wpErrorKey } from "../../_utils/errors"
import { useConfig, useCreateListing, useListedMonKeys, useWpUuid } from "../../_hooks/queries"
import { usePcMons, type PcSlotMon } from "../../_hooks/usePcMons"
import { Button, Icon, Sprite, SpriteStage, TypeBadge } from "../ui"
import { LotForm } from "./LotForm"
import { FormError, MoneyField, PublishBar, PublishedPanel, Summary, useAttemptKey } from "./parts"

const FORMATS: WpFormat[] = ["fixed", "auction", "offer", "trade"]
/** How many species a trade can ask for. */
const MAX_WANTS = 6

/** A species name typed by the seller: trimmed, one space between words, no empty entries. */
const cleanWant = (s: string) => s.trim().replace(/\s+/g, " ")

/**
 * Sell a Pokémon: the PC on the left, the listing on the right (one column at a time on a
 * narrow pane: Elegir, then Publicar). The picker reads the seller's LIVE PC, so
 * «propiedad verificada» means the listing records the slot and the content hash and the
 * server proves at settlement that it is still the same individual.
 *
 * One pick is a single listing; two or more (up to `config.lotMax`) are a Lote and the form
 * becomes `LotForm`. Without a `lotMax` from the server a second pick replaces the first. The four formats show only their own fields; the server decides
 * the auction bounds and the field message comes back mapped from `WP_AUCTION_BOUNDS`.
 */
export function SellMon({
  step,
  onStep,
  head,
  onPickItems,
}: {
  step: "pick" | "form"
  onStep: (next: "pick" | "form") => void
  /** The page head (title and kind switch), rendered at the top of the picker column. */
  head: ReactNode
  /** From the empty-PC state: «Vender objetos». */
  onPickItems: () => void
}) {
  const t = useTranslations("wigglypop")
  const uuid = useWpUuid()
  const { boxes, isLoading, error, refetch } = usePcMons()
  // Already up for sale: flagged «En venta» and not pickable (the server would refuse it).
  const listedKeys = useListedMonKeys()
  const { data: cfg } = useConfig()
  const create = useCreateListing()
  const attempt = useAttemptKey()

  const [boxIdx, setBoxIdx] = useState(0)
  const [picks, setPicks] = useState<PcSlotMon[]>([])
  const [full, setFull] = useState(false)
  const [swapped, setSwapped] = useState(false)
  const [format, setFormat] = useState<WpFormat>("fixed")
  const [price, setPrice] = useState("")
  const [buyNow, setBuyNow] = useState("")
  const [inc, setInc] = useState("50")
  const [days, setDays] = useState(3)
  const [wants, setWants] = useState<string[]>([])
  const [draft, setDraft] = useState("")
  const [open, setOpen] = useState(false)
  const [plus, setPlus] = useState(false)
  const [note, setNote] = useState("")
  const [done, setDone] = useState<{ name: string; sub: string; id: number | null } | null>(null)

  const lotMax = cfg?.lotMax ?? 1
  // Exactly one pick is a single listing; two or more are a Lote (LotForm).
  const picked = picks.length === 1 ? picks[0] : null
  const livePicks = picks.filter((p) => !listedKeys.has(p.pokemonKey)).length
  const isPicked = (m: PcSlotMon) => picks.some((p) => p.box === m.box && p.index === m.index)

  const box = boxes[Math.min(boxIdx, Math.max(0, boxes.length - 1))]
  // A box is 30 slots; the server only sends the occupied ones.
  const grid = useMemo(() => {
    const slots: (PcSlotMon | null)[] = Array.from({ length: 30 }, () => null)
    for (const m of box?.mons ?? []) if (m.index >= 0 && m.index < 30) slots[m.index] = m
    return slots
  }, [box])

  /** Any edit clears a refused publish and starts a new attempt (new body, new key). */
  const edit = <T,>(setter: (v: T) => void) => (v: T) => {
    if (create.isError) create.reset()
    attempt.renew()
    setter(v)
  }

  const pick = (m: PcSlotMon) => {
    if (create.isError) create.reset()
    attempt.renew()
    setFull(false)
    if (lotMax <= 1) {
      // The server offers no lots: one Pokémon per listing, the last tap wins.
      if (picks.length === 1 && !isPicked(m)) setSwapped(true)
      setPicks([m])
      setPrice(String(m.value))
      return
    }
    if (isPicked(m)) {
      const rest = picks.filter((p) => !(p.box === m.box && p.index === m.index))
      setPicks(rest)
      if (rest.length === 1) setPrice(String(rest[0].value))
      return
    }
    if (picks.length >= lotMax) {
      setFull(true)
      return
    }
    setPicks([...picks, m])
    if (picks.length === 0) setPrice(String(m.value))
  }

  const isTrade = format === "trade"
  const isAuction = format === "auction"
  const amount = parseInt(price, 10) || 0
  const ready = !!picked && !!uuid && (isTrade ? open || wants.length > 0 : amount > 0)
  const why = !picked ? t("vender.why.pick") : isTrade && !ready ? t("vender.why.wants") : !isTrade && !amount ? t("vender.why.price") : ""

  const verdict = (() => {
    if (!picked || !cfg || !amount) return null
    const g = goodPrice(amount, picked.value, cfg.goodPricePct)
    if (!g) return null
    if (g.good) return { tone: "wp-ok", key: "vender.verdictGood" }
    return g.pct > 15 ? { tone: "wp-mid", key: "vender.verdictAbove" } : { tone: "wp-ok", key: "vender.verdictInline" }
  })()

  const addWant = () => {
    const w = cleanWant(draft)
    if (!w || wants.length >= MAX_WANTS || wants.some((x) => x.toLowerCase() === w.toLowerCase())) {
      setDraft("")
      return
    }
    edit(setWants)([...wants, w])
    setOpen(false)
    setDraft("")
  }

  function publish() {
    if (!picked || !ready || !uuid) return
    const body = {
      sellerUuid: uuid,
      kind: "mon",
      format,
      title: picked.name,
      note: note.trim() || undefined,
      // A trade carries the valuation as its price: it is what the server shows as the worth.
      price: isTrade ? picked.value : amount,
      escrow: true,
      durationDays: isAuction ? days : undefined,
      buyNow: isAuction && parseInt(buyNow, 10) > 0 ? parseInt(buyNow, 10) : undefined,
      minIncrement: isAuction ? Math.min(parseInt(inc, 10) || 50, amount || 50) : undefined,
      wants: isTrade ? (open ? [] : wants) : undefined,
      tradePlus: isTrade ? plus : undefined,
      mon: {
        pokemonKey: picked.pokemonKey,
        sourceBox: picked.box,
        sourceIndex: picked.index,
        dex: picked.dex,
        species: picked.species,
        form: picked.form,
        palette: picked.palette,
        name: picked.name,
        level: picked.level,
        nature: picked.nature,
        ability: picked.ability,
        gender: picked.gender,
        heldItem: picked.heldItem,
        ivs: picked.ivs,
        evs: picked.evs,
        stats: picked.stats,
        moves: picked.moves,
      },
    }
    create.mutate(
      { body, idempotencyKey: attempt.get() },
      {
        onSuccess: (raw: any) => {
          attempt.renew()
          setDone({
            name: picked.name,
            id: typeof raw?.id === "number" ? raw.id : null,
            sub: isTrade
              ? t("vender.doneSubTrade")
              : `${t(FORMAT_LABEL_KEY[format])} · ₽${fmt(amount)}`,
          })
        },
      },
    )
  }

  const reset = () => {
    setDone(null)
    setPicks([])
    setFull(false)
    setSwapped(false)
    setWants([])
    setOpen(false)
    setNote("")
    setBuyNow("")
    setFormat("fixed")
    onStep("pick")
  }

  const fee = cfg ? protection(amount, cfg.feeRate) : 0
  const errorCode = create.isError ? wpErrorCode(create.error) : undefined
  const boundsError = errorCode === "WP_AUCTION_BOUNDS"
  const otherError = create.isError && !boundsError ? t(wpErrorKey(create.error)) : null

  // ── left: the PC ─────────────────────────────────────────────────────────────
  let pc: ReactNode
  if (error) {
    pc = (
      <div className="wp-empty wp-bad" role="alert">
        <span className="wp-ring">
          <Icon name="alert" size={30} />
        </span>
        <h3>{t("vender.pcErrorTitle")}</h3>
        <p>{t("vender.pcErrorBody")}</p>
        <Button variant="accent" onClick={() => void refetch()}>
          {t("vender.retry")}
        </Button>
      </div>
    )
  } else if (isLoading) {
    pc = (
      <div className="wp-slots" role="status" aria-busy="true">
        {Array.from({ length: 30 }).map((_, i) => (
          <span key={i} className="wp-sk" style={{ aspectRatio: "1", borderRadius: 14 }} />
        ))}
      </div>
    )
  } else if (boxes.length === 0) {
    pc = (
      <div className="wp-empty">
        <span className="wp-ring">
          <Icon name="box" size={30} />
        </span>
        <h3>{t("vender.pcEmptyTitle")}</h3>
        <p>{t("vender.pcEmptyBody")}</p>
        <Button variant="accent" onClick={onPickItems}>
          {t("vender.sellItems")}
        </Button>
      </div>
    )
  } else {
    pc = (
      <>
        <div className="wp-row wp-wrap" style={{ gap: "8px 14px" }}>
          <div className="wp-seg" role="group" aria-label={t("vender.boxAria")}>
            {boxes.map((b, i) => (
              <button
                key={b.box}
                type="button"
                className={cn(box?.box === b.box && "wp-on")}
                aria-pressed={box?.box === b.box}
                onClick={() => setBoxIdx(i)}
              >
                {t("vender.boxLabel", { n: b.box + 1 })}
                <span className="wp-n">{b.mons.length}</span>
              </button>
            ))}
          </div>
          <span className="wp-muted wp-grow" style={{ fontWeight: 600 }}>
            {/* A pick that is now on sale (just published) no longer counts as chosen. */}
            {livePicks > 1
              ? t("vender.pickedMany", { count: livePicks })
              : livePicks === 1
                ? t(lotMax > 1 ? "vender.pickedOneMore" : "vender.pickedOne")
                : t(lotMax > 1 ? "vender.pickedNoneLots" : "vender.pickedNone")}
          </span>
        </div>
        {full && <span className="wp-faint" style={{ fontSize: 12.5 }}>{t("vender.lotFull", { max: lotMax })}</span>}
        {swapped && picked && lotMax <= 1 && <span className="wp-faint" style={{ fontSize: 12.5 }}>{t("vender.oneOnly")}</span>}
        <div className="wp-slots">
          {grid.map((m, i) =>
            m && listedKeys.has(m.pokemonKey) ? (
              <button
                key={i}
                type="button"
                className="wp-slot wp-has wp-listed"
                aria-disabled="true"
                aria-label={t("vender.slotListedAria", { name: m.name, level: m.level })}
              >
                <Sprite mon={m} className="wp-spr" />
                <span className="wp-flag" aria-hidden="true">
                  {t("vender.listedFlag")}
                </span>
                <span className="wp-lv">{t("common.levelDot", { level: m.level })}</span>
              </button>
            ) : m ? (
              <button
                key={i}
                type="button"
                className={cn("wp-slot wp-has", isPicked(m) && "wp-on")}
                aria-pressed={isPicked(m)}
                aria-label={t("vender.slotAria", { name: m.name, level: m.level })}
                onClick={() => pick(m)}
              >
                <Sprite mon={m} className="wp-spr" />
                {m.shiny && <span className="sr-only">{t("common.shinyBadge")}</span>}
                <span className="wp-lv">{t("common.levelDot", { level: m.level })}</span>
                {isPicked(m) && (
                  <span className="wp-mark">
                    <Icon name="check" size={12} stroke={3} />
                  </span>
                )}
              </button>
            ) : (
              <span key={i} className="wp-slot wp-none" aria-hidden="true" title={t("vender.emptySlot")} />
            ),
          )}
        </div>
        <div className="wp-note">
          <Icon name="shieldCheck" size={18} className="wp-i" />
          <span>{t("vender.pcNote")}</span>
        </div>
      </>
    )
  }

  // ── right: the listing ───────────────────────────────────────────────────────
  let form: ReactNode
  if (done) {
    form = <PublishedPanel name={done.name} sub={done.sub} listingId={done.id} onMore={reset} />
  } else if (picks.length > 1) {
    form = (
      <LotForm
        picks={picks}
        onRemove={(m) => pick(m)}
        onBack={() => onStep("pick")}
        onDone={setDone}
      />
    )
  } else if (!picked) {
    form = (
      <div className="wp-empty">
        <span className="wp-ring">
          <Icon name="tag" size={30} />
        </span>
        <h3>{t("vender.guideTitle")}</h3>
        <p>{t("vender.guideBody")}</p>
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
          <SpriteStage mon={picked} className="wp-thumb wp-lg">
            <Sprite mon={picked} className="wp-spr" />
          </SpriteStage>
          <div className="wp-col wp-grow" style={{ gap: 2 }}>
            <b className="wp-trunc" style={{ fontSize: 16 }}>
              {picked.name}
            </b>
            <span className="wp-muted" style={{ fontSize: 12.5 }}>
              {t("common.levelIvPercent", { level: picked.level, pct: picked.ivPct })} · {picked.nature}
            </span>
            <span className="wp-row" style={{ gap: 5 }}>
              {picked.types.map((ty) => (
                <TypeBadge key={ty} type={ty} size="sm" />
              ))}
            </span>
            <span className="wp-row" style={{ gap: 5, fontSize: 12.5, fontWeight: 600 }}>
              <Icon name="shieldCheck" size={13} />
              {t("vender.trustMon")}
            </span>
          </div>
        </div>

        <div className="wp-field">
          <span className="wp-lab">{t("vender.formatLabel")}</span>
          <div className="wp-fmt">
            {FORMATS.map((f) => (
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
        </div>

        {!isTrade && (
          <>
            <div className="wp-fgrid">
              <MoneyField
                label={isAuction ? t("vender.bidStart") : t("vender.priceLabel")}
                value={price}
                onChange={edit(setPrice)}
                invalid={boundsError}
              />
              {isAuction && (
                <>
                  <MoneyField
                    label={t("vender.buyNow")}
                    placeholder={t("vender.buyNowPlaceholder")}
                    value={buyNow}
                    onChange={edit(setBuyNow)}
                    invalid={boundsError}
                  />
                  <MoneyField label={t("vender.increment")} value={inc} onChange={edit(setInc)} invalid={boundsError} />
                  <div className="wp-field">
                    <span className="wp-lab">{t("vender.duration")}</span>
                    <div className="wp-stepper" style={{ alignSelf: "flex-start", height: 44 }}>
                      <Button variant="ghost" size="sm" iconOnly aria-label={t("vender.daysDecAria")} disabled={days <= 1} onClick={() => edit(setDays)(Math.max(1, days - 1))}>
                        <Icon name="minus" size={16} />
                      </Button>
                      <b style={{ minWidth: 62 }}>{t("vender.days", { count: days })}</b>
                      <Button variant="ghost" size="sm" iconOnly aria-label={t("vender.daysIncAria")} disabled={days >= 7} onClick={() => edit(setDays)(Math.min(7, days + 1))}>
                        <Icon name="plus" size={16} />
                      </Button>
                    </div>
                  </div>
                </>
              )}
            </div>
            {boundsError && <FormError>{t("errors.auctionBounds")}</FormError>}
            <div className="wp-row wp-wrap" style={{ gap: "4px 8px" }}>
              <span className="wp-muted" style={{ fontSize: 13, fontWeight: 600 }}>
                {t("vender.valueMon", { price: fmt(picked.value) })}
              </span>
              <Button variant="ghost" size="sm" onClick={() => edit(setPrice)(String(picked.value))}>
                {t("vender.useValue")}
              </Button>
            </div>
            {verdict && <div className={cn("wp-verdict", verdict.tone)}>{t(verdict.key)}</div>}
          </>
        )}

        {isTrade && (
          <>
            <div className="wp-field">
              <span className="wp-lab">{t("vender.wantsLabel")}</span>
              {wants.length > 0 && (
                <div className="wp-row wp-wrap" style={{ gap: 6 }}>
                  {wants.map((w) => (
                    <button
                      key={w}
                      type="button"
                      className="wp-chip wp-acc"
                      aria-label={t("vender.wantsRemove", { name: w })}
                      onClick={() => edit(setWants)(wants.filter((x) => x !== w))}
                    >
                      {w}
                      <Icon name="x" size={12} />
                    </button>
                  ))}
                </div>
              )}
              <div className="wp-row" style={{ gap: 8 }}>
                <input
                  className="wp-inp"
                  value={draft}
                  placeholder={t("vender.wantsInput")}
                  aria-label={t("vender.wantsInputAria")}
                  maxLength={40}
                  disabled={wants.length >= MAX_WANTS}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      addWant()
                    }
                  }}
                />
                <Button variant="neutral" disabled={!cleanWant(draft) || wants.length >= MAX_WANTS} onClick={addWant}>
                  {t("vender.wantsAdd")}
                </Button>
              </div>
            </div>
            <button
              type="button"
              className={cn("wp-sw", open && "wp-on")}
              role="switch"
              aria-checked={open}
              onClick={() => {
                edit(setOpen)(!open)
                if (!open) setWants([])
              }}
            >
              {t("vender.openToAny")}
              <span className="wp-track" />
            </button>
            <button
              type="button"
              className={cn("wp-sw", plus && "wp-on")}
              role="switch"
              aria-checked={plus}
              onClick={() => edit(setPlus)(!plus)}
            >
              {t("vender.tradePlus")}
              <span className="wp-track" />
            </button>
          </>
        )}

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

        {!isTrade && amount > 0 && cfg && (
          <Summary
            label={isAuction ? t("vender.sumGetAuction") : t("vender.sumGet")}
            collect={amount}
            pay={amount + fee}
            feePct={pct(cfg.feeRate)}
          />
        )}

        {otherError && <FormError>{otherError}</FormError>}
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
        {pc}
        <div className="wp-vd-next">
          <Button variant="accent" size="lg" className="wp-block" disabled={picks.length === 0} onClick={() => onStep("form")}>
            {t("vender.next")}
          </Button>
        </div>
      </div>
      <div className="wp-vd-form">{form}</div>
    </>
  )
}
