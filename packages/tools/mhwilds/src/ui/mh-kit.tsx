"use client"

import React from "react"
import { useToolOnline } from "@boffmedia/tool-kit"
import { MHWILDS_NS, MHWILDS_UI_NS, useToolT } from "../i18n"
import {
  Badge, CAPTION, CAPTION_11, Chip, chipClasses, ErrorState, Icon, Modal, Panel, Progress, Seg, SkeletonStack, StatChip, ToolActions, ToolHeader, ToolSearch, cn,
  type IconName, type ToolActionsProps,
} from "@boffmedia/ui"
import {
  MH_VARS, MH_HUE_SCOPE, MH_INK_TEXT, rarClamp, rarVar, attributeColor, attributeIcon, normalizeAttributeKey, SK_COLOR, skillCategory,
  SHARP_ORDER, RES_ORDER,
} from "./mh-helpers"
import { useMhwildsItemAsset, MhwildsItemAssetProvider } from "../bestiary/item-assets"
import type { MhwildsItemAssetReference } from "../bestiary/assets"
import { mhwildsAttributeAsset } from "../bestiary/assets"
import { getWeaponTypeIcon } from "../planner/_components/equipment-utils"

// ── app chassis (full-bleed inside the host's box) ───────────────────────────
/**
 * A `layout: "document"` chassis (see `ToolManifest.layout`): it grows with its
 * content and the HOST scrolls it.
 *
 * The min-height fills the host's box without the package knowing anything
 * about the host's chrome. Never write `calc(100dvh - var(--nav-h))` here:
 * `--nav-h` is defined in apps/web's globals.css ONLY, so in the launcher the
 * whole declaration is invalid and silently dropped. Viewport math belongs to
 * the host, never to a tool package.
 *
 * `100%` is the fallback rather than `100dvh` because a host that gives its
 * tools a definite box is the common case, and a bare `min-h-full` would not
 * do: on the web the ancestor chain has no definite height, so `100%` resolves
 * to `auto` and the chassis would quietly collapse to its content.
 */
export function MhApp({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <MhwildsItemAssetProvider>
      <div
        style={MH_VARS}
        className={`flex flex-col min-w-0 min-h-[var(--tool-vh,100%)] bg-base text-txt relative ${className}`}
      >
        {children}
      </div>
    </MhwildsItemAssetProvider>
  )
}

export function MhBody({ children, className = "", ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={`flex-1 min-h-0 ${className}`} {...rest}>
      {children}
    </div>
  )
}

export function MhWrap({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`px-[clamp(1rem,2.4vw,2.25rem)] pt-5 pb-16 ${className}`}>{children}</div>
}

// ── top toolbar ──────────────────────────────────────────────────────────────
/**
 * The shared `ToolHeader` (bar density) with the MH hue. The sticky roster column
 * offsets its own top AND height by `--tool-bar-h`, so it lines up with the bar.
 *
 * The strip reads `--tool-sticky-top`, the ONE thing a document-layout tool
 * needs from its host: how far below the scroll container's top edge its chrome
 * must stick. That is not the host's total chrome height, which is why it cannot
 * reuse `--nav-h`. On the web the scroller IS the document and the Navbar
 * overlays its top, so the bar must clear it; in the launcher the scroller
 * starts below all the chrome, so 0 is correct — and 0 is the fallback.
 */
export const MH_HUE = "var(--mh-bright)"

export function MhBar({
  title, sub, titleSlot, tabs, meta, actions, sticky = true,
}: {
  title?: React.ReactNode
  /** One sentence-case line under the title (hidden below `sm`). */
  sub?: React.ReactNode
  /** Replaces the plain title text (the planner's build name is an editable input).
   *  It still renders inside the bar's `<h1>`. */
  titleSlot?: React.ReactNode
  /** The view switch. Sits inline in the title row, wrapping only when it must. */
  tabs?: React.ReactNode
  /** Muted count text, before the actions. */
  meta?: React.ReactNode
  /** The action cluster: `ToolHeaderButton`s and/or `<MhActions … />`. */
  actions?: React.ReactNode
  /** Off for a bar that is not the top of a scrolling region (the weapon tree). */
  sticky?: boolean
}) {
  return (
    <ToolHeader
      density="bar"
      hue={MH_HUE}
      title={titleSlot ?? title}
      description={sub}
      tabs={tabs}
      meta={meta}
      actions={actions}
      sticky={sticky}
    />
  )
}

/** The shared `ToolActions` cluster with this package's labels and the MH hue. */
export function MhActions(props: Omit<ToolActionsProps, "labels" | "hue">) {
  const t = useToolT(MHWILDS_UI_NS)
  const labels = React.useMemo(() => ({
    share: t("actions.share"), save: t("actions.save"), saves: t("actions.saves"), import: t("actions.import"),
    export: t("actions.export"), reset: t("actions.reset"), resetConfirm: t("actions.resetConfirm"),
    resetYes: t("actions.resetYes"), cancel: t("actions.cancel"), more: t("actions.more"), noSaves: t("actions.noSaves"),
  }), [t])
  return <ToolActions labels={labels} hue={MH_HUE} {...props} />
}

export function MhBarSide({ children }: { children: React.ReactNode }) {
  return <div className="flex items-center gap-2 flex-wrap ml-auto">{children}</div>
}

// view switch (emerald-scoped, inline in the title row): a quiet segmented control,
// sentence case, the active segment carries the tool's tint.
export function MhModes({ options, value, onChange, "aria-label": ariaLabel }: { options: { value: string; label: React.ReactNode }[]; value: string; onChange: (v: string) => void; "aria-label"?: string }) {
  return (
    <span className={MH_HUE_SCOPE}>
      <Seg size="sm" options={options.map((o) => ({ value: o.value, label: o.label }))} value={value} onChange={onChange} aria-label={ariaLabel} />
    </span>
  )
}

// ── panel ─────────────────────────────────────────────────────────────────────
export function MhPanel({
  title, icon, count, aside, children, className = "",
}: {
  title?: React.ReactNode; icon?: IconName; count?: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode; className?: string
}) {
  const hasAside = count != null || !!aside
  return (
    <Panel
      className={className}
      title={title ? <span className={MH_INK_TEXT}>{title}</span> : undefined}
      media={icon ? <Icon name={icon} size={15} className="text-[var(--mh-bright)]" /> : undefined}
      aside={hasAside ? (
        <>
          {count != null && <span className={cn(CAPTION_11, "tabular-nums text-txt-muted")}>{count}</span>}
          {aside}
        </>
      ) : undefined}
      bodyClassName="px-[0.9375rem] py-3.5"
    >
      {children}
    </Panel>
  )
}

export function MhLabel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={cn(CAPTION, "text-txt-dim mb-[0.4375rem]", className)}>{children}</div>
}

// ── rarity label ──────────────────────────────────────────────────────────────
export function MhRarity({ rarity, long }: { rarity?: number; long?: boolean }) {
  return (
    <span
      className="font-mono text-10 leading-none font-bold tracking-display flex-none"
      style={{ color: rarVar(rarity) }}
    >
      {long ? `R${rarClamp(rarity)}` : `R${rarClamp(rarity)}`}
    </span>
  )
}


// ── element / status chip ─────────────────────────────────────────────────────
export function MhAttributeIcon({
  type,
  size = 13,
  muted = false,
  title,
  className = "",
  style,
}: {
  type?: string
  size?: number
  muted?: boolean
  title?: string
  className?: string
  style?: React.CSSProperties
}) {
  const [gameIconFailed, setGameIconFailed] = React.useState(false)
  const gameIcon = mhwildsAttributeAsset(type)

  React.useEffect(() => {
    setGameIconFailed(false)
  }, [gameIcon])

  return (
    <span
      className={`inline-flex h-4 w-4 flex-none items-center justify-center ${className}`}
      style={{ color: muted ? "var(--line-2)" : attributeColor(type), ...style }}
      title={title}
    >
      {gameIcon && !gameIconFailed ? (
        <img
          src={gameIcon}
          alt=""
          aria-hidden="true"
          width={size}
          height={size}
          className="h-auto w-auto object-contain"
          onError={() => setGameIconFailed(true)}
        />
      ) : (
        <Icon name={attributeIcon(type)} size={size} />
      )}
    </span>
  )
}

export function MhAttribute({ type, value, hidden, label }: { type: string; value: number; hidden?: boolean; label?: string }) {
  const t = useToolT(MHWILDS_NS)
  const resolvedLabel = label ?? t(normalizeAttributeKey(type))
  return (
    <span className={`inline-flex items-center gap-[0.4375rem] px-2.5 py-1.5 bg-base-2 border border-line font-mono text-12 leading-none ${hidden ? "opacity-60" : ""}`} title={resolvedLabel}>
      <MhAttributeIcon type={type} />
      <span>{resolvedLabel} {value}{hidden ? ` ${t("hidden")}` : ""}</span>
    </span>
  )
}

/** Kept as the public name used by the weapon/tree screens. */
export function MhElement(props: { type: string; value: number; hidden?: boolean; label?: string }) {
  return <MhAttribute {...props} />
}

// ── stat trio ─────────────────────────────────────────────────────────────────
export function MhStat3({ items }: { items: { value: React.ReactNode; label: string; mod?: "attack" | "def"; color?: string }[] }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {items.map((it, i) => (
        <StatChip
          key={i}
          size="sm"
          className="min-w-0 justify-center"
          value={<span style={{ color: it.color || (it.mod === "attack" ? "#ff7a5c" : it.mod === "def" ? "var(--info)" : "var(--text)") }}>{it.value}</span>}
          label={it.label}
        />
      ))}
    </div>
  )
}

// ── resistances row ───────────────────────────────────────────────────────────
export function MhResistances({ res, labelFor }: { res: Record<string, number>; labelFor?: (k: string) => string }) {
  const t = useToolT(MHWILDS_NS)
  return (
    <div className="grid grid-cols-5 gap-[0.3125rem]">
      {RES_ORDER.map((rk) => {
        const v = res[rk] || 0
        const tone = v > 0 ? "text-ok" : v < 0 ? "text-bad" : "text-txt-muted"
        return (
          <div key={rk} className="text-center py-[0.4375rem] px-0.5 bg-base-2 border border-line">
            <MhAttributeIcon type={rk} size={12} className="mx-auto mb-[0.3125rem]" />
            <div className={`font-mono text-14 leading-none font-bold ${tone}`}>{v > 0 ? "+" : ""}{v}</div>
            <div className={cn(CAPTION, "text-txt-dim mt-[3px]")}>{(labelFor?.(rk) ?? t(rk)).slice(0, 3)}</div>
          </div>
        )
      })}
    </div>
  )
}

// ── sharpness bar (object form: {red,orange,…}) ──────────────────────────────
export function MhSharpness({ sharpness, legend }: { sharpness: Record<string, number>; legend?: string }) {
  const total = SHARP_ORDER.reduce((a, s) => a + (sharpness[s.key] || 0), 0) || 1
  return (
    <div>
      <div className="flex h-[0.9375rem] bg-base-deep border border-line overflow-hidden">
        {SHARP_ORDER.map((s) => {
          const v = sharpness[s.key] || 0
          if (v <= 0) return null
          return <div key={s.key} style={{ width: `${(v / total) * 100}%`, background: s.color }} />
        })}
      </div>
      {legend && <div className="mt-1.5 font-mono text-10 leading-none text-txt-dim">{legend}</div>}
    </div>
  )
}

// ── skill row (pips + level, category-tinted) ────────────────────────────────
export function MhSkillRow({
  name, level, maxLevel, kind, desc,
}: { name: string; level: number; maxLevel: number; kind?: string; desc?: string }) {
  const capped = Math.min(level, maxLevel)
  const over = Math.max(0, level - maxLevel)
  const sk = SK_COLOR[skillCategory(kind)]
  return (
    <div
      className={`grid grid-cols-[1fr_auto] items-center gap-2.5 py-2 px-[0.6875rem] bg-base-2 border border-line transition-colors ${over ? "border-l-2 border-l-warn" : "border-l-2"}`}
      style={over ? undefined : ({ borderLeftColor: sk } as React.CSSProperties)}
      title={desc}
    >
      <div className="min-w-0">
        <div className="font-body text-13 leading-tight font-semibold truncate">{name}</div>
        {desc && <div className="font-mono text-11 leading-tight text-txt-dim mt-0.5 truncate">{desc}</div>}
      </div>
      <div className="flex items-center gap-[3px]">
        {Array.from({ length: Math.max(maxLevel, 1) }).map((_, i) => (
          <span
            key={i}
            className="w-2 h-3.5 -skew-x-12"
            style={{ background: i < capped ? sk : "var(--line-2)" }}
          />
        ))}
        {over > 0 && <span className="font-mono text-11 leading-none font-bold text-warn ml-1">+{over}</span>}
      </div>
    </div>
  )
}

export function MhCatLegend({ labels }: { labels: Record<string, string> }) {
  const cats: (keyof typeof SK_COLOR)[] = ["attack", "element", "defense", "utility"]
  return (
    <div className="flex flex-wrap gap-x-3 gap-y-1">
      {cats.map((c) => (
        <span key={c} className={cn(CAPTION, "inline-flex items-center gap-1.5 text-txt-muted")}>
          <i className="w-2 h-2" style={{ background: SK_COLOR[c] }} />
          {labels[c]}
        </span>
      ))}
    </div>
  )
}

// ── equipment slot (loadout) ─────────────────────────────────────────────────
export function MhSlot({
  icon, imageSrc, imageAlt, imageFilter, fallbackImageSrc, kind, name, rarity, filled, current, onOpen,
}: {
  icon: IconName
  imageSrc?: string
  imageAlt?: string
  imageFilter?: string
  fallbackImageSrc?: string
  kind: string
  name: string
  rarity?: number
  filled: boolean
  current?: boolean
  onOpen: () => void
}) {
  const isCurrent = current ?? false
  const [imageFailed, setImageFailed] = React.useState(false)
  React.useEffect(() => setImageFailed(false), [imageSrc])
  const resolvedImageSrc = imageFailed && fallbackImageSrc && fallbackImageSrc !== imageSrc
    ? fallbackImageSrc
    : imageSrc
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-current={isCurrent || undefined}
      className={`group relative grid min-w-0 grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 w-full text-left py-[0.6875rem] px-[0.8125rem] bg-panel border cursor-pointer transition-colors duration-fast hover:bg-panel-2 focus-edge ${isCurrent ? "border-[var(--mh)] shadow-[0_0_0_1px_var(--mh)]" : "border-line hover:border-line-2"}`}
    >
      <span className={`absolute left-0 top-0 bottom-0 w-[3px] bg-[var(--mh)] transition-opacity duration-fast ${filled ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`} />
      <span className={`w-11 h-11 grid place-items-center flex-none ${filled ? "text-[var(--mh-bright)]" : "text-txt-dim border border-line bg-panel-2"}`}>
        {resolvedImageSrc ? (
          <img
            src={resolvedImageSrc}
            alt={imageAlt || ""}
            aria-hidden={!imageAlt}
            width={40}
            height={40}
            draggable={false}
            className={`h-10 w-10 object-contain ${filled ? "" : "opacity-30"}`}
            style={imageFilter ? { filter: imageFilter } : undefined}
            onError={() => {
              if (fallbackImageSrc && fallbackImageSrc !== imageSrc) setImageFailed(true)
            }}
          />
        ) : (
          <Icon name={icon} size={20} />
        )}
      </span>
      <span className="min-w-0 flex flex-col gap-0.5">
        <span className={cn(CAPTION, "text-txt-dim")}>{kind}</span>
        <span className={`font-body text-14 leading-tight truncate ${filled ? "text-txt font-semibold" : "text-txt-dim italic font-medium"}`}>{name}</span>
      </span>
      <span className="flex items-center gap-2 flex-none">
        {filled && rarity != null && <MhRarity rarity={rarity} />}
        <Icon name="chevronRight" size={16} className="text-txt-dim" />
      </span>
    </button>
  )
}

// ── decoration socket ────────────────────────────────────────────────────────
export function MhDecoSocket({
  size, decoName, decoSlot, slotImageSrc, decoImageSrc, decoImageFilter, onOpen, onClear,
}: { size: number; decoName?: string | null; decoSlot?: number; slotImageSrc: string; decoImageSrc?: string; decoImageFilter?: string; onOpen: () => void; onClear?: () => void }) {
  const t = useToolT(MHWILDS_UI_NS)
  const filled = !!decoName
  const partial = filled && decoSlot != null && decoSlot < size
  const [decoImageFailed, setDecoImageFailed] = React.useState(false)
  React.useEffect(() => setDecoImageFailed(false), [decoImageSrc])
  const showDecorationImage = filled && !!decoImageSrc && !decoImageFailed
  return (
    <div className={`grid grid-cols-[1.5rem_1fr_auto] items-center gap-[0.5625rem] w-full py-[0.4375rem] px-2.5 bg-base-2 border border-line border-l-2 transition-colors hover:bg-panel ${partial ? "border-l-warn" : filled ? "border-l-[var(--mh)]" : "border-l-line-2 hover:border-l-[var(--mh)]"}`}>
      <button type="button" onClick={onOpen} aria-label={t("slotLevel", { size })} className="size-6 grid place-items-center flex-none font-mono text-11 leading-none font-bold text-[var(--mh-bright)] focus-ring">
        {showDecorationImage ? (
          <img
            src={decoImageSrc}
            alt=""
            aria-hidden="true"
            width={20}
            height={20}
            draggable={false}
            className="block h-5 w-5 object-contain"
            style={decoImageFilter ? { filter: decoImageFilter } : undefined}
            onError={() => setDecoImageFailed(true)}
          />
        ) : (
          <img
            src={slotImageSrc}
            alt=""
            aria-hidden="true"
            width={22}
            height={22}
            draggable={false}
            className="block h-[1.375rem] w-[1.375rem] object-contain"
          />
        )}
      </button>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left bg-transparent border-0 p-0 cursor-pointer focus-ring">
        <span className={`block font-body text-12 leading-tight truncate ${filled ? "text-txt" : "text-txt-dim italic"}`}>
          {filled ? decoName : t("emptySlot", { size })}
        </span>
      </button>
      {filled && (
        <span className="flex items-center gap-1.5">
          {partial && <span className={cn(CAPTION, "text-warn")}>{decoSlot}/{size}</span>}
          {onClear && (
            <button type="button" onClick={onClear} aria-label={t("removeJewel")} className="text-txt-dim size-6 grid place-items-center hover:text-bad focus-ring">
              <Icon name="x" size={13} />
            </button>
          )}
        </span>
      )}
    </div>
  )
}

// slot pips (weapon/armor decoration slots)
export function MhSlotPips({ slots, imagePath }: { slots?: number[]; imagePath?: (slot: number) => string }) {
  const active = (slots || []).filter((s) => s > 0)
  if (!active.length || !imagePath) return null
  return (
    <span className="flex items-center justify-end gap-1">
      {active.map((s, i) => (
        <img
          key={i}
          src={imagePath(s)}
          alt=""
          aria-hidden="true"
          width={22}
          height={22}
          draggable={false}
          className="h-[1.375rem] w-[1.375rem] object-contain"
        />
      ))}
    </span>
  )
}

// ── material row (+ optional owned toggle) ───────────────────────────────────
export function MhMaterial({
  name, rarity, quantity, owned, onToggle, item, assetVersion,
}: {
  name: string
  rarity?: number
  quantity: number
  owned?: boolean
  onToggle?: () => void
  item?: MhwildsItemAssetReference | null
  assetVersion?: string
}) {
  const t = useToolT(MHWILDS_UI_NS)
  const imageSrc = useMhwildsItemAsset(item, assetVersion)
  const [imageFailed, setImageFailed] = React.useState(false)

  React.useEffect(() => setImageFailed(false), [imageSrc])

  return (
    <div className="grid grid-cols-[auto_1fr_auto] items-center gap-2.5 py-2 px-[0.6875rem] bg-base-2 border border-line">
      <span
        className="grid h-8 w-8 flex-none place-items-center overflow-hidden"
      >
        {imageSrc && !imageFailed ? (
          <img
            src={imageSrc}
            alt=""
            aria-hidden="true"
            width={32}
            height={32}
            draggable={false}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-contain p-0.5"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span
            className="h-3 w-3 rotate-45 border"
            style={{
              borderColor: rarVar(rarity),
              background: rarClamp(rarity) >= 7 ? rarVar(rarity) : "transparent",
            }}
          />
        )}
      </span>
      <span className="min-w-0">
        <span className="font-body text-13 leading-tight truncate">{name}</span>{" "}
        <span className="font-mono text-10 leading-none text-txt-dim">R{rarClamp(rarity)}</span>
      </span>
      <span className="flex items-center gap-1.5">
        <span className="font-mono text-13 leading-none font-bold text-txt">×{quantity}</span>
        {onToggle && (
          <button type="button" onClick={onToggle} aria-label={t("markObtained")} aria-pressed={!!owned} className={`size-6 grid place-items-center border cursor-pointer focus-edge ${owned ? "bg-[var(--mh-soft)] border-[var(--mh)] text-[var(--mh-bright)]" : "border-line-2 text-txt-dim"}`}>
            <Icon name="check" size={12} />
          </button>
        )}
      </span>
    </div>
  )
}

// ── equipment selector row (drawer) ──────────────────────────────────────────
export interface MhEquipItemData {
  name: string
  rarity?: number
  skills?: { name: string; level: number }[]
  attack?: number
  affinity?: number
  defense?: number
  slots?: number[]
}
export function MhEquipItem({
  item, kind, selected, onPick, slotImagePath,
}: { item: MhEquipItemData; kind: "weapon" | "armor" | "charm"; selected?: boolean; onPick: () => void; slotImagePath?: (slot: number) => string }) {
  const t = useToolT(MHWILDS_NS)
  const tUi = useToolT(MHWILDS_UI_NS)
  const isSel = selected ?? false
  const skills = (item.skills || []).map((s) => `${s.name} ${s.level}`)
  const stat =
    kind === "weapon" ? (
      <><b className="text-txt">{tUi("atk")} {item.attack}</b><br />{(item.affinity ?? 0) >= 0 ? "+" : ""}{item.affinity}% {t("affinity")}</>
    ) : kind === "charm" ? (
      <b className="text-txt">{t("rarity")} {rarClamp(item.rarity)}</b>
    ) : (
      <b className="text-txt">{t("def")} {item.defense}</b>
    )
  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={isSel || undefined}
      className={`grid grid-cols-[auto_1fr_auto] items-center gap-[0.6875rem] w-full text-left py-[0.6875rem] px-3 bg-base-2 border cursor-pointer transition-colors duration-fast hover:bg-panel-2 hover:border-line-2 focus-edge ${isSel ? "border-[var(--mh)] shadow-[inset_0_0_0_1px_var(--mh)]" : "border-line"}`}
    >
      <MhRarity rarity={item.rarity} />
      <span className="min-w-0">
        <span className="block font-body text-14 leading-[1.2] font-semibold truncate">{item.name}</span>
        {skills.length > 0 && (
          <span className="mt-[0.3125rem] flex flex-wrap gap-1">
            {skills.map((s) => <MhTag key={s} sk>{s}</MhTag>)}
          </span>
        )}
      </span>
      <span className="flex min-w-[5rem] flex-none flex-col items-end gap-1 whitespace-nowrap text-right font-mono text-12 leading-[1.4] font-semibold text-txt-muted">
        <span>{stat}</span>
        {item.slots && item.slots.some((x) => x > 0) && <MhSlotPips slots={item.slots} imagePath={slotImagePath} />}
      </span>
    </button>
  )
}

// ── set bonus row ─────────────────────────────────────────────────────────────
export interface MhSetBonusData {
  bonusName: string
  pieces: number
  activeAt?: number | null
  nextAt?: number
  skill?: { name: string } | null
}
export function MhSetBonus({ bonus }: { bonus: MhSetBonusData }) {
  const t = useToolT(MHWILDS_UI_NS)
  const active = bonus.activeAt != null
  return (
    <div className={`py-[0.5625rem] px-[0.6875rem] bg-base-2 border border-line ${active ? "" : "opacity-50"}`}>
      <div className="flex items-center gap-2">
        <span className="font-display text-12 leading-none font-bold uppercase tracking-text">{bonus.bonusName}</span>
        <span className="ml-auto inline-flex gap-[3px]">
          {[1, 2, 3, 4, 5].map((n) => (
            <i key={n} className="w-[0.4375rem] h-[0.4375rem] rounded-full" style={{ background: n <= bonus.pieces ? "var(--mh)" : "var(--line-2)" }} />
          ))}
        </span>
      </div>
      <div className={`mt-[0.3125rem] font-mono text-11 leading-[1.3] ${active ? MH_INK_TEXT : "text-txt-dim"}`}>
        {active ? (
          <><Icon name="check" size={11} className="align-[-1px]" /> {bonus.skill ? bonus.skill.name : bonus.bonusName} · {bonus.activeAt} {t("pieces")}</>
        ) : (
          <>{t("requires")} {bonus.nextAt} {t("piecesN")} ({bonus.pieces}/{bonus.nextAt})</>
        )}
      </div>
    </div>
  )
}

// ── skeleton loadout (loading state) ─────────────────────────────────────────
export function MhSkeletonSlots({ n = 6 }: { n?: number }) {
  const t = useToolT(MHWILDS_NS)
  return <SkeletonStack rows={n} h={66} gap={12} label={t("states.loading")} />
}

// ── meter ─────────────────────────────────────────────────────────────────────
export function MhMeter({ pct, className = "", "aria-label": ariaLabel }: { pct: number; className?: string; "aria-label"?: string }) {
  return (
    <span className={MH_HUE_SCOPE}>
      <Progress value={pct} className={cn("h-1.5", className)} aria-label={ariaLabel} />
    </span>
  )
}

// ── progress ring ─────────────────────────────────────────────────────────────
export function MhRing({ pct, label }: { pct: number; label: React.ReactNode }) {
  return (
    <div
      className="w-[2.625rem] h-[2.625rem] rounded-full flex-none grid place-items-center relative isolate"
      style={{ background: `conic-gradient(var(--mh) ${pct}%, var(--line) 0)` }}
    >
      <span className="w-8 h-8 rounded-full bg-panel absolute" />
      <span className="relative font-mono text-11 leading-none font-bold text-txt z-local-1">{label}</span>
    </div>
  )
}

// ── search input ─────────────────────────────────────────────────────────────
/** The shared `SearchInput`. It used to be a square 42px box while every other
 *  field in the product carried the `cut-tag` chamfer at 38 or 45px — the tool's
 *  emerald tint is what makes it feel like MH, not a third input geometry. */
export function MhSearch({ value, onChange, placeholder, shortcut }: { value: string; onChange: (v: string) => void; placeholder?: string; shortcut?: boolean }) {
  const t = useToolT(MHWILDS_UI_NS)
  return (
    <span className={MH_HUE_SCOPE}>
      <ToolSearch
        value={value}
        onChange={onChange}
        placeholder={placeholder || t("search")}
        shortcut={shortcut}
        className="flex-1 min-w-0"
      />
    </span>
  )
}

// ── type chip (tree type rail / drawer filters) ──────────────────────────────
export function MhTypeChip({
  icon, weaponType, label, count, selected, disabled, onClick,
}: {
  icon?: IconName; weaponType?: string; label: React.ReactNode; count?: React.ReactNode
  selected?: boolean
  disabled?: boolean; onClick?: () => void
}) {
  const isSel = selected ?? false
  const body = (
    <>
      {weaponType ? <MhWeaponIcon weaponType={weaponType} size={14} color={isSel ? "var(--mh-bright)" : "var(--muted)"} /> : icon && <Icon name={icon} size={14} />}
      {label}
      {count != null && <span className={cn(CAPTION, isSel ? MH_INK_TEXT : "text-txt-dim")}>{count}</span>}
    </>
  )
  if (disabled) {
    return <span aria-disabled="true" className={cn(chipClasses(false, "sm"), "normal-case opacity-disabled cursor-not-allowed")}>{body}</span>
  }
  return (
    <span className={MH_HUE_SCOPE}>
      <Chip selected={isSel} onClick={onClick} className="normal-case">{body}</Chip>
    </span>
  )
}

/** Render the extracted in-game weapon glyph and tint it without flattening
 *  the source artwork. Multiply makes the rarity color land on the light
 *  source pixels while keeping the darker game-art details visible. */
export function MhWeaponIcon({
  weaponType = "great-sword", size = 28, color = "currentColor", className = "",
}: { weaponType?: string; size?: number; color?: string; className?: string }) {
  const source = getWeaponTypeIcon(weaponType)
  const [failed, setFailed] = React.useState(false)

  React.useEffect(() => {
    setFailed(false)
  }, [source])

  if (failed) return <Icon name="sword" size={size} className={className} style={{ color }} />

  const imageMask = {
    maskImage: `url("${source}")`,
    WebkitMaskImage: `url("${source}")`,
    maskPosition: "center",
    WebkitMaskPosition: "center",
    maskRepeat: "no-repeat",
    WebkitMaskRepeat: "no-repeat",
    maskSize: "contain",
    WebkitMaskSize: "contain",
  } as React.CSSProperties

  return (
    <span
      aria-hidden="true"
      className={`relative inline-block flex-none ${className}`}
      style={{ width: size, height: size }}
    >
      <img
        src={source}
        alt=""
        width={size}
        height={size}
        draggable={false}
        className="absolute inset-0 h-full w-full object-contain"
        onError={() => setFailed(true)}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ ...imageMask, backgroundColor: color, mixBlendMode: "multiply" }}
      />
    </span>
  )
}

// ── item row (drawer selector) ───────────────────────────────────────────────
export function MhItem({
  selected, onPick, children,
}: { selected?: boolean; onPick: () => void; children: React.ReactNode }) {
  const isSel = selected ?? false
  return (
    <button
      type="button"
      onClick={onPick}
      aria-current={isSel || undefined}
      className={`grid grid-cols-[auto_1fr_auto] items-center gap-[0.6875rem] w-full text-left py-[0.6875rem] px-3 bg-base-2 border cursor-pointer transition-colors duration-fast hover:bg-panel-2 focus-edge ${isSel ? "border-[var(--mh)] shadow-[inset_0_0_0_1px_var(--mh)]" : "border-line hover:border-line-2"}`}
    >
      {children}
    </button>
  )
}

export function MhTag({ children, sk }: { children: React.ReactNode; sk?: boolean }) {
  return (
    <span className={sk ? MH_HUE_SCOPE : "contents"}>
      <Badge tone={sk ? "accent" : "neutral"} className="normal-case tracking-text">{children}</Badge>
    </span>
  )
}

// ── weapon tree node (positioned by the tree via style) ──────────────────────
export function MhNodeCard({
  name, weaponType, rarity, attack, special, style, selected, dim, owned, onSelect,
}: {
  name: string; weaponType?: string; rarity?: number; attack: number
  special: { type: string; value: number } | null
  style: React.CSSProperties; selected: boolean; dim: boolean; owned: boolean; onSelect: () => void
}) {
  const t = useToolT(MHWILDS_UI_NS)
  const rarityColor = rarVar(rarity)
  return (
    <button
      type="button"
      data-node
      onClick={onSelect}
      title={name}
      aria-label={name}
      style={{
        ...style,
        "--cut-line": selected ? "var(--mh)" : rarityColor,
        "--node-rarity": rarityColor,
        "--node-rarity-soft": `color-mix(in srgb, ${rarityColor} 13%, transparent)`,
        "--node-rarity-line": `color-mix(in srgb, ${rarityColor} 48%, transparent)`,
      } as React.CSSProperties}
      className={`absolute box-border flex h-full flex-col justify-between overflow-hidden bg-panel border border-[var(--node-rarity)] p-2.5 text-left cursor-pointer transition-[border-color,box-shadow,transform,opacity] duration-fast hover:-translate-y-0.5 hover:border-line-2 cut-corner cut-corner-edge corner-12 ${selected ? "!border-[var(--mh)] shadow-[0_0_0_1px_var(--mh),0_12px_30px_-14px_#000]" : ""} ${dim ? "opacity-[0.34]" : ""} focus-edge`}
    >
      <span className="pointer-events-none absolute inset-y-0 left-0 w-[3px] bg-[var(--node-rarity)] opacity-80" />

      <span className="flex min-w-0 items-center gap-2.5 pr-1">
        <span className="grid h-10 w-10 flex-none place-items-center border border-[var(--node-rarity-line)] bg-[var(--node-rarity-soft)]">
          <MhWeaponIcon weaponType={weaponType} size={28} color="var(--node-rarity)" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="mb-1 flex items-center gap-1.5">
            <MhRarity rarity={rarity} />
            {owned && <Icon name="check" size={11} className="text-[var(--mh-bright)]" />}
          </span>
          <span className="block truncate font-body text-13 font-semibold leading-[1.1]">{name}</span>
        </span>
      </span>

      <span className="flex min-w-0 items-center gap-2 border-t border-line pt-1.5 font-mono text-10 leading-none">
        <span className="inline-flex items-baseline gap-1 text-txt-muted">
          <span className={CAPTION}>{t("atk")}</span>
          <b className="text-12 text-txt">{attack}</b>
        </span>
        {special && (
          <span className="h-3.5 w-px bg-line" />
        )}
        {special && (
          <span className="inline-flex min-w-0 items-center gap-1" style={{ color: attributeColor(special.type) }}>
            <MhAttributeIcon type={special.type} size={11} />{special.value}
          </span>
        )}
      </span>
    </button>
  )
}

// ── drawer (selector / detail) ───────────────────────────────────────────────
export function MhDrawer({
  icon, iconName, title, sub, onClose, tools, children,
}: {
  icon?: React.ReactNode; iconName?: IconName; title: React.ReactNode; sub?: React.ReactNode; onClose: () => void; tools?: React.ReactNode; children: React.ReactNode
}) {
  return (
    <Modal
      open
      placement="end"
      onClose={onClose}
      bodyClassName="p-0"
      title={
        <span style={MH_VARS} className="flex items-center gap-[0.6875rem] normal-case">
          {(iconName || icon) && (
            <span className="flex-none text-[var(--mh-bright)]">{icon || <Icon name={iconName!} size={18} />}</span>
          )}
          <span className="min-w-0 flex flex-col gap-1">
            <span className="font-display text-16 leading-[1.1] font-bold uppercase tracking-text not-italic">{title}</span>
            {sub && <span className="font-mono text-11 font-normal leading-none text-txt-muted">{sub}</span>}
          </span>
        </span>
      }
    >
      {/* Modal portals to <body>, outside MhApp: re-apply the MH variables and hue. */}
      <div style={MH_VARS} className="contents">
        {tools && <div className="sticky top-0 z-local-1 flex flex-col gap-2.5 border-b border-line bg-panel px-4 py-3"><span className={MH_HUE_SCOPE}>{tools}</span></div>}
        <div className="px-4 py-3 pb-10">{children}</div>
      </div>
    </Modal>
  )
}

/**
 * A failed data load, said once and said correctly.
 *
 * Catalog screens read their game data from the local pack; the bestiary also
 * uses a server-backed monster source. The interesting question on a failure
 * is therefore whether the local pack or the network-backed bestiary is
 * unavailable. With no network, the transport's own message ("Failed to
 * fetch") is noise and "try again" is advice the player cannot act on, so
 * this says what is actually true and drops the retry.
 *
 * On the desktop the shell puts the same verdict in a banner above the tool.
 * Agreeing with it is the point: two different explanations for one outage read
 * as two separate faults. On the web there is no such banner, which is why this
 * lives in the package rather than in a host.
 */
export function MhLoadError({
  title,
  detail,
  onRetry,
  children,
}: {
  title: string
  detail?: string
  /** The screen's existing refresh. Not offered while offline (retrying cannot help). */
  onRetry?: () => void
  children?: React.ReactNode
}) {
  const t = useToolT(MHWILDS_NS)
  const online = useToolOnline()
  if (!online) {
    return <ErrorState size="panel" title={t("app.offlineTitle")} description={t("app.offlineLead")} />
  }
  return (
    <ErrorState size="panel" title={title} description={detail} onRetry={onRetry}>
      {children}
    </ErrorState>
  )
}
