"use client"

import { useEffect, useMemo, useState } from "react"

import { cn } from "@boffmedia/ui/cn"
import {
  Badge, CAPTION, CAPTION_11, CARD_HIT, Chip, IconButton, Icon, Modal, Progress, StatChip, Table,
  type IconName, type TableColumn, type Tone,
} from "@boffmedia/ui"
import type { TcgCard } from "./service"
import { optionalT, TCGP_NS, useLocale, useToolT } from "../i18n"
import {
  cssVars, typeColor, typeGlyph, localTypeIcon, normType, rarityMeta, isPokemon, pct, padNum, localCardArt, localPackArt,
} from "./tcgp-maps"

// ── Type pip ─────────────────────────────────────────────────────────────────
export function TcgTypePip({ type, size = 20, title }: { type: string; size?: number; title?: string }) {
  const c = typeColor(type)
  const [imageFailed, setImageFailed] = useState(false)
  useEffect(() => setImageFailed(false), [type])

  return (
    <span
      title={title}
      className="inline-grid place-items-center flex-none rounded-full font-bold leading-none"
      style={cssVars({
        width: size, height: size, fontSize: Math.round(size * 0.62),
        background: `color-mix(in srgb, ${c} 22%, var(--panel))`,
        color: c, border: `1px solid color-mix(in srgb, ${c} 55%, transparent)`,
      })}
    >
      {imageFailed ? (
        typeGlyph(type)
      ) : (
        <img
          src={localTypeIcon(type)}
          alt=""
          aria-hidden="true"
          className="h-[72%] w-[72%] object-contain"
          onError={() => setImageFailed(true)}
        />
      )}
    </span>
  )
}

// ── Rarity marks (◆ / ★ / ♛) ─────────────────────────────────────────────────
export function TcgRarityMarks({ rarity, size = 12 }: { rarity: string; size?: number }) {
  const r = rarityMeta(rarity)
  if (r.kind === "crown") {
    return (
      <span className="leading-none text-accent" style={{ fontSize: size + 2, filter: "drop-shadow(0 0 6px var(--accent-soft))" }}>
        ♛
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-[2px]" aria-label={r.raw}>
      {Array.from({ length: r.n }).map((_, i) =>
        r.kind === "star" ? (
          <i key={i} className="block bg-warn" style={{ width: size, height: size, clipPath: "polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)" }} />
        ) : (
          <i key={i} className="block rounded-[1px]" style={{ width: size, height: size, transform: "rotate(45deg)", background: "linear-gradient(135deg,#cfd8e6,#8f9bb0)", boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.35)" }} />
        ),
      )}
    </span>
  )
}

// ── Card art window ──────────────────────────────────────────────────────────
// The window is a CSS «señal» frame (type glyph + label). Where real card art
// is available it renders inside that same frame, falling back to the glyph if
// every source fails, so the frame is identical either way.
function TcgCardArt({ card, glyphLabel }: { card: TcgCard; glyphLabel: string }) {
  const locale = useLocale()
  const sources = useMemo(() => {
    const list: string[] = []
    if (card.image) list.push(card.image.startsWith("http") && !/\.(png|jpg|jpeg|webp)$/i.test(card.image) ? `${card.image}/high.webp` : card.image)
    list.push(localCardArt(card.setId, card.id, locale))
    if (locale !== "en") list.push(localCardArt(card.setId, card.id, "en"))
    return list
  }, [card.image, card.setId, card.id, locale])
  const [idx, setIdx] = useState(0)
  useEffect(() => setIdx(0), [card.id])

  if (idx < sources.length) {
    return (
      <img
        src={sources[idx]}
        alt=""
        aria-hidden="true"
        loading="lazy"
        className="absolute left-1/2 top-1/2 h-auto max-h-full max-w-full -translate-x-1/2 -translate-y-1/2"
        onError={() => setIdx((i) => i + 1)}
      />
    )
  }
  // CSS signal fallback — glyph + type label, coloured by --tc.
  return (
    <>
      <span className="leading-none [font-size:clamp(30px,8vw,56px)]" style={{ color: "color-mix(in srgb, var(--tc) 62%, transparent)" }}>
        {typeGlyph(card.types?.[0])}
      </span>
      <span
        className={cn(CAPTION, "absolute inset-x-0 bottom-[0.3125rem] text-center")}
        style={{ color: "color-mix(in srgb, var(--tc) 78%, var(--text))" }}
      >
        {glyphLabel}
      </span>
    </>
  )
}

// ── Editor step button ───────────────────────────────────────────────────────
function StepBtn({ dir, disabled, onClick }: { dir: "minus" | "plus"; disabled?: boolean; onClick?: () => void }) {
  const t = useToolT(TCGP_NS)
  return (
    <IconButton
      name={dir} size="sm" voice="quiet" aria-label={t(dir === "minus" ? "a11y.decrease" : "a11y.increase")}
      disabled={disabled} onClick={onClick}
    />
  )
}

// ── Set tag ──────────────────────────────────────────────────────────────────
/** The expansion code on a solid accent label (A1, A2a, …). */
export function TcgSetTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="cut cut-edge-slant slant-4 [--cut-line:var(--accent)] flex-none bg-accent px-[0.4375rem] py-1 font-display text-12 font-bold leading-none text-accent-ink">
      {children}
    </span>
  )
}

// ── Card face ────────────────────────────────────────────────────────────────
export interface CardFaceProps {
  card: TcgCard
  count?: number
  editable?: boolean
  showAmounts?: boolean
  dim?: boolean
  onAdd?: (c: TcgCard) => void
  onRemove?: (c: TcgCard) => void
  onOpen?: (c: TcgCard) => void
}
export function TcgCardFace({ card, count = 0, editable, showAmounts = true, dim, onAdd, onRemove, onOpen }: CardFaceProps) {
  const t = useToolT(TCGP_NS)
  const tl = (key: string, fallback: string) => optionalT(t, key, fallback)
  const r = rarityMeta(card.rarity)
  const missing = dim != null ? dim : count === 0
  const pk = isPokemon(card)
  const primary = card.types?.[0]
  const c = typeColor(primary)
  const isEx = /\bex$/i.test(card.name.trim())

  const rarityBorder =
    r.kind === "crown" ? "border-accent-line" :
    r.kind === "star" ? "border-warn/[0.45]" : "border-line-2"

  const catLabel = tl(`app.category.${(card.category || "").toLowerCase()}`, card.category || "")
  const typeLabel = primary ? tl(`types.${normType(primary)}`, catLabel).toUpperCase() : catLabel.toUpperCase()

  return (
    <div
      className={cn(
        "group relative isolate flex flex-col overflow-hidden rounded-[9px] border border-solid shadow-[inset_0_1px_0_rgba(255,255,255,0.03),0_6px_16px_rgba(0,0,0,0.28)] transition-[transform,border-color,box-shadow] duration-fast",
        rarityBorder,
        r.kind === "crown" && "bg-[linear-gradient(180deg,var(--accent-soft),var(--panel)_44%)]",
        onOpen && "hover:-translate-y-1 hover:shadow-[0_10px_26px_rgba(0,0,0,0.42)] has-[:focus-visible]:-translate-y-1",
        missing && "opacity-disabled grayscale hover:opacity-70",
      )}
      style={cssVars({
        "--tc": c,
        "--tc-deep": `color-mix(in srgb, ${c} 50%, var(--bg-deep))`,
        ...(r.kind === "crown" ? {} : { background: `linear-gradient(180deg, color-mix(in srgb, ${c} 16%, var(--panel)), var(--panel) 46%)` }),
        ...(isEx ? { boxShadow: `0 0 0 1px color-mix(in srgb, ${c} 40%, transparent) inset, 0 6px 16px rgba(0,0,0,0.28)` } : {}),
      })}
    >
      {/* The one tab stop of a card that opens a detail. */}
      {onOpen && (
        <button
          type="button" className={CARD_HIT} aria-label={t("a11y.openCard", { name: `${card.name} — ${catLabel}` })}
          onClick={() => onOpen(card)}
        />
      )}
      {/* top row — name · PS · type */}
      <div className="flex items-center gap-[0.375rem] px-2 pb-1 pt-[0.4375rem]">
        <span className="flex-1 truncate font-display text-12 font-bold leading-none tracking-text text-txt">{card.name}</span>
        {pk && card.hp != null && (
          <span className="inline-flex flex-none items-baseline gap-[2px] font-mono text-12 font-bold leading-none text-txt">
            <small className="text-10 text-txt-muted">PS</small>{card.hp}
          </span>
        )}
        {primary && <TcgTypePip type={primary} size={16} title={typeLabel} />}
      </div>

      {/* art window — real art when present, glyph «señal» otherwise */}
      <div
        className="relative mx-[0.4375rem] grid aspect-[8/11] flex-none place-items-center overflow-hidden rounded-[5px] border border-solid"
        aria-hidden="true"
        style={{
          borderColor: `color-mix(in srgb, ${c} 30%, transparent)`,
          background: `repeating-linear-gradient(135deg, color-mix(in srgb, ${c} 14%, transparent) 0 6px, transparent 6px 12px), color-mix(in srgb, var(--tc-deep) 34%, var(--bg-deep))`,
        }}
      >
        <TcgCardArt card={card} glyphLabel={typeLabel} />
        {isEx && (
          <span className="absolute left-[0.375rem] top-[0.3125rem] font-display text-12 font-extrabold italic leading-none text-accent [text-shadow:0_0_8px_var(--accent-soft)]">ex</span>
        )}
      </div>

      {/* foot — rarity · set·id */}
      <div className="flex items-center gap-[0.3125rem] px-2 pb-[0.4375rem] pt-[0.3125rem]">
        <TcgRarityMarks rarity={card.rarity} size={9} />
        <span className="ml-auto font-mono text-10 font-semibold leading-none tracking-display text-txt-dim">{card.setId}·{padNum(card.localId || card.id)}</span>
      </div>

      {/* count badge / add-lock */}
      {!editable && count > 0 && showAmounts && (
        <span className="pointer-events-none absolute right-[0.6875rem] top-[2rem] z-local-3 rounded-full border border-solid border-line-2 bg-base-deep/80 px-[0.375rem] py-[3px] font-mono text-11 font-bold leading-none text-txt backdrop-blur-sm">
          ×{count}
        </span>
      )}
      {missing && !editable && (
        <span className="pointer-events-none absolute right-[0.6875rem] top-[1.875rem] z-local-3 grid h-6 w-6 place-items-center rounded-full border border-dashed border-line-2 bg-base-deep/70 text-txt-dim">
          <Icon name="plus" size={16} />
        </span>
      )}

      {/* editor */}
      {editable && (
        <div
          className="absolute inset-x-0 bottom-0 z-local-4 flex items-center justify-between gap-1 bg-[linear-gradient(0deg,var(--bg-deep),color-mix(in_srgb,var(--bg-deep)_10%,transparent))] px-2 py-[0.4375rem]"
        >
          <StepBtn dir="minus" disabled={count === 0} onClick={() => onRemove?.(card)} />
          <span className="font-mono text-15 font-bold text-txt">{count}</span>
          <StepBtn dir="plus" onClick={() => onAdd?.(card)} />
        </div>
      )}
    </div>
  )
}

// ── Card grid ────────────────────────────────────────────────────────────────
export type Density = "compacta" | "comoda" | "espaciosa"
const DENSITY_MIN: Record<Density, number> = { compacta: 112, comoda: 150, espaciosa: 190 }
const DENSITY_GAP: Record<Density, number> = { compacta: 9, comoda: 14, espaciosa: 20 }

export interface CardGridProps {
  cards: TcgCard[]
  effective?: (id: string) => number
  editable?: boolean
  showAmounts?: boolean
  allColored?: boolean
  hideMissing?: boolean
  density?: Density
  onAdd?: (c: TcgCard) => void
  onRemove?: (c: TcgCard) => void
  onOpen?: (c: TcgCard) => void
}
export function TcgCardGrid({
  cards, effective, editable, showAmounts = true, allColored, hideMissing,
  density = "comoda", onAdd, onRemove, onOpen,
}: CardGridProps) {
  const items = hideMissing ? cards.filter((c) => (effective?.(c.id) || 0) > 0) : cards
  return (
    <div
      className="grid"
      style={{
        gap: DENSITY_GAP[density],
        gridTemplateColumns: `repeat(auto-fill, minmax(${DENSITY_MIN[density]}px, 1fr))`,
      }}
    >
      {items.map((c) => {
        const n = effective?.(c.id) || 0
        return (
          <TcgCardFace
            key={c.id} card={c} count={n} editable={editable} showAmounts={showAmounts}
            dim={allColored ? false : n === 0} onAdd={onAdd} onRemove={onRemove} onOpen={onOpen}
          />
        )
      })}
    </div>
  )
}

// ── Progress bar / set progress ──────────────────────────────────────────────
export function TcgBar({ pct: p, hue, label }: { pct: number; hue?: string; label?: string }) {
  const bar = <Progress value={p} aria-label={label} />
  // A set's own colour re-points the accent the fill is drawn from.
  return hue ? <span className="contents" style={cssVars({ "--accent": hue, "--accent-bright": hue })}>{bar}</span> : bar
}

export function TcgSetProgress({ label, sub, have, total }: { label: string; sub?: string; have: number; total: number }) {
  const p = total ? Math.round((have / total) * 100) : 0
  return (
    <div className="grid gap-[0.4375rem]">
      <div className="flex items-baseline gap-[0.625rem]">
        <span className="font-display text-14 font-bold uppercase leading-none tracking-text text-txt">{label}</span>
        {sub && <span className="font-mono text-11 leading-none text-txt-dim">{sub}</span>}
        <span className="flex-1" />
        <span className="font-mono text-13 leading-none text-txt-muted">{have}<span className="text-txt-dim">/{total}</span></span>
        <span className="min-w-[2.375rem] text-right font-mono text-13 font-bold leading-none text-accent">{p}%</span>
      </div>
      <TcgBar pct={p} label={label} />
    </div>
  )
}

// ── Pack tile (real pack art with CSS booster fallback) ──────────────────────
function packArt(setId: string, packId: string): string {
  // Through the host: same origin on the web, the cached `boffasset://` scheme
  // in the app, which is what keeps 147 MB of art off the installer.
  return localPackArt(setId, packId)
}
export function TcgPackTile({ setId, packId, name, onOpen }: { setId: string; packId?: string; name: string; onOpen?: () => void }) {
  const t = useToolT(TCGP_NS)
  const [failed, setFailed] = useState(false)
  return (
    <button
      type="button" onClick={onOpen} aria-label={t("app.sobres.tileAria", { name, setId })}
      className="group relative flex w-full items-center justify-center border-0 bg-transparent p-0 transition-transform hover:-translate-y-1 focus-ring"
    >
      {failed ? (
          <span className="relative grid aspect-[3/4.2] w-full place-items-center">
            <span className="pointer-events-none absolute inset-x-0 top-[14%] h-[0.375rem] opacity-50 [background:repeating-linear-gradient(90deg,rgba(255,255,255,0.5)_0_3px,transparent_3px_7px)]" aria-hidden="true" />
            <span className="text-44 text-white/85" style={{ textShadow: "0 0 16px rgba(255,255,255,0.4)" }}>◆</span>
          </span>
        ) : (
          <img src={packArt(setId, packId || name)} alt={name} loading="lazy" className="block h-auto max-h-[18rem] w-full object-contain" onError={() => setFailed(true)} />
        )}
    </button>
  )
}

// ── Stat tile ────────────────────────────────────────────────────────────────
export function TcgStatTile({ icon, label, value, sub, tone }: {
  icon?: IconName; label: string; value: React.ReactNode; sub?: string; tone?: Tone
}) {
  const tile = (
    <StatChip
      size="md" tone={tone ?? "accent"} value={value} hint={sub} className="gap-1.5 bg-panel py-2"
      label={icon ? <span className="inline-flex items-center gap-1.5"><Icon name={icon} size={13} />{label}</span> : label}
    />
  )
  return tile
}

// ── Progress ring ────────────────────────────────────────────────────────────
export function TcgRing({ pct: p, size = 132, stroke = 11, children }: { pct: number; size?: number; stroke?: number; children?: React.ReactNode }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const off = c * (1 - Math.min(100, Math.max(0, p)) / 100)
  return (
    <div className="relative flex-none" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--accent)" strokeWidth={stroke}
          strokeDasharray={c} strokeDashoffset={off} strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: "stroke-dashoffset 0.5s" }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">{children}</div>
    </div>
  )
}

// ── Odds table ───────────────────────────────────────────────────────────────
export interface OddsTableRow { pack: string; setCode?: string; perSlot: number[]; aggregate: number; best?: boolean }
export function TcgOddsTable({ rows, slotLabels, aggLabel, packLabel, bestLabel }: {
  rows: OddsTableRow[]; slotLabels: string[]; aggLabel: string; packLabel: string; bestLabel: string
}) {
  const columns: TableColumn[] = [
    { key: "pack", label: packLabel },
    ...slotLabels.map((s, j) => ({ key: `s${j}`, label: s, numeric: true })),
    { key: "agg", label: aggLabel, numeric: true },
  ]
  const data = rows.map((r) => {
    const row: Record<string, React.ReactNode> = {
      pack: (
        <span className="flex items-center gap-2">
          {r.pack}
          {r.best && <Badge tone="accent"><Icon name="trophy" size={11} />{bestLabel}</Badge>}
        </span>
      ),
      agg: <span className={r.best ? "text-accent" : "text-txt"}>{pct(r.aggregate)}</span>,
    }
    r.perSlot.forEach((p, j) => { row[`s${j}`] = <span className="text-txt-muted">{pct(p)}</span> })
    return row
  })
  return <Table dense columns={columns} rows={data} rowKey={(_, i) => rows[i]?.pack ?? i} />
}

// ── Card detail drawer ───────────────────────────────────────────────────────
export interface CardDrawerProps {
  card: TcgCard
  list?: TcgCard[]
  count: number
  editable?: boolean
  labels: Record<string, string>
  onAdd?: (c: TcgCard) => void
  onRemove?: (c: TcgCard) => void
  onNav?: (c: TcgCard) => void
  onClose: () => void
}
export function TcgCardDrawer({ card, list, count, editable, labels, onAdd, onRemove, onNav, onClose }: CardDrawerProps) {
  const idx = list ? list.findIndex((c) => c.id === card.id) : -1
  const step = (d: number) => { if (idx >= 0 && list && list[idx + d]) onNav?.(list[idx + d]) }

  useEffect(() => {
    // Escape belongs to the Modal; the arrows page through the list.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") step(1)
      else if (e.key === "ArrowLeft") step(-1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const pk = isPokemon(card)
  const r = rarityMeta(card.rarity)

  return (
    <Modal
      open
      placement="end"
      onClose={onClose}
      title={<span className="inline-flex items-center gap-3"><TcgSetTag>{card.setId}</TcgSetTag>{card.name}</span>}
      aside={
        <>
          <IconButton name="back" size="sm" voice="quiet" aria-label={labels.prev} onClick={() => step(-1)} />
          <IconButton name="arrow" size="sm" voice="quiet" aria-label={labels.next} onClick={() => step(1)} />
        </>
      }
      bodyClassName="p-0"
    >
        <div className="grid grid-cols-1 content-start gap-[1.375rem] p-[1.125rem] sm:grid-cols-[minmax(0,12.5rem)_1fr]">
          <div className="sm:sticky sm:top-0">
            <TcgCardFace card={card} count={count} showAmounts={count > 0} dim={false} />
            <div className="mt-[0.875rem] flex items-center gap-3 border border-solid border-line bg-panel px-[0.875rem] py-3">
              {editable ? (
                <>
                  <StepBtn dir="minus" disabled={count === 0} onClick={() => onRemove?.(card)} />
                  <b className="min-w-[2.125rem] text-center font-mono text-22 font-bold text-txt">{count}</b>
                  <StepBtn dir="plus" onClick={() => onAdd?.(card)} />
                  <span className={cn(CAPTION_11, "leading-snug text-txt-muted")}>{labels.inCollection}</span>
                </>
              ) : (
                <span className={cn("font-mono text-12 font-semibold", count ? "text-ok" : "text-txt-dim")}>
                  {count ? `×${count} ${labels.owned}` : labels.notOwned}
                </span>
              )}
            </div>
          </div>

          <div className="grid content-start gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <TcgRarityMarks rarity={card.rarity} size={12} />
              <span className="font-mono text-12 text-txt-muted">{r.raw}</span>
            </div>
            <Spec2>
              <Spec k={labels.number} v={`${card.setId} · #${padNum(card.localId || card.id)}`} />
              <Spec k={labels.expansion} v={card.setName} />
            </Spec2>
            {pk && (
              <Spec2>
                {card.types?.[0] && <Spec k={labels.type} v={<><TcgTypePip type={card.types[0]} size={22} />{card.types.join(" · ")}</>} />}
                {card.hp != null && <Spec k={labels.hp} v={<span className="font-mono text-18 font-bold text-txt">{card.hp} PS</span>} />}
                {card.weaknesses?.[0] && <Spec k={labels.weakness} v={<><TcgTypePip type={card.weaknesses[0].type} size={22} />{card.weaknesses[0].type} <span className="font-mono text-txt-muted">{card.weaknesses[0].value}</span></>} />}
                {card.retreat != null && <Spec k={labels.retreat} v={card.retreat ? Array.from({ length: card.retreat }).map((_, i) => <TcgTypePip key={i} type="colorless" size={20} />) : "—"} />}
              </Spec2>
            )}
            {card.boosters && card.boosters.length > 0 && (
              <Spec k={labels.availableIn} v={<span className="flex flex-wrap gap-1">{card.boosters.map((b) => <Chip key={b.id} className="normal-case">{b.name}</Chip>)}</span>} />
            )}
            {card.illustrator && <Spec k={labels.illustrator} v={card.illustrator} />}
            {card.description && <p className="border-l-2 border-solid border-accent-line pl-3 text-14 italic leading-relaxed text-txt-muted">{card.description}</p>}
          </div>
        </div>
    </Modal>
  )
}

function Spec({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="grid gap-[0.3125rem]">
      <span className={cn(CAPTION, "text-txt-muted")}>{k}</span>
      <span className="flex flex-wrap items-center gap-2 text-15 leading-snug text-txt">{v}</span>
    </div>
  )
}
function Spec2({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-4">{children}</div>
}
