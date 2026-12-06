// Showcase specimen (phase 4, T9): display-only copy of the MH pieces; the tool uses packages/tools/mhwilds.
"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Badge, CAPTION, CAPTION_11, DkTable, Icon, Seg, type DkColumn, type IconName } from "@boffmedia/ui"
import { MhStars } from "@boffmedia/tools-mhwilds/bestiary/bst-kit"
import { useMhwildsItemAsset } from "@boffmedia/tools-mhwilds/bestiary/item-assets"
import type { MhwildsItemAssetReference } from "@boffmedia/tools-mhwilds/bestiary/assets"
import {
  MH_ELEMENT_KEYS,
  MH_AILMENT_KEYS,
  MH_STATUS_KEYS,
  normalizeAttributeKey,
  attributeColor,
  MH_HUE_SCOPE,
} from "@boffmedia/tools-mhwilds/ui/mh-helpers"
import { MhAttributeIcon, MhRarity } from "@boffmedia/tools-mhwilds/ui/mh-kit"
import { useToolT } from "@boffmedia/tools-mhwilds/i18n"

// v3 «Señal» — MH Wilds Bestiary detail molecules (weakness/hitzone/drops/
// strategy). Mirrors v3-mh-monsters-kit.jsx; prop-driven (mock data). [deferred]

const ELEMENT_SHORT: Record<string, string> = {
  fire: "FUE",
  water: "AGU",
  thunder: "RAY",
  ice: "HIE",
  dragon: "DRA",
}
export const MH_WEAK_ORDER = [...MH_ELEMENT_KEYS]
export const MH_ELEM: Record<string, { color: string; short: string }> = Object.fromEntries(
  MH_WEAK_ORDER.map((key) => [key, { color: attributeColor(key), short: ELEMENT_SHORT[key] }]),
)

const MH_INK_TEXT_C = "text-[color:var(--mh-bright)] [[data-theme=light]_&]:text-[color:var(--mh-ink)]"
const HZ_COLOR: Record<string, string> = { great: "#46e39a", good: "#8fd6a0", ok: "var(--warn)", poor: "var(--line-2)" }
const HZ_TEXT: Record<string, string> = { great: "#46e39a", good: "#8fd6a0", ok: "var(--warn)", poor: "var(--dim)" }
function hzTone(v: number): string {
  return v >= 45 ? "great" : v >= 30 ? "good" : v >= 15 ? "ok" : "poor"
}

// ── weakness grid ─────────────────────────────────────────────────────────────
export interface MhWeak {
  element: string
  stars: number
  condition?: string
}
export function MhWeaknessGrid({ weaknesses }: { weaknesses: MhWeak[] }) {
  const tAttribute = useToolT("tools.mhwilds")
  const byEl: Record<string, MhWeak> = {}
  weaknesses.forEach((w) => (byEl[w.element] = w))
  const rows = MH_WEAK_ORDER.map((el) => byEl[el] || { element: el, stars: 0 })
  return (
    <div className="grid gap-[0.4375rem] [grid-template-columns:repeat(auto-fit,minmax(7.5rem,1fr))]">
      {rows.map((w) => {
        const m = MH_ELEM[w.element]
        return (
          <div
            key={w.element}
            style={{ "--ec": m.color } as React.CSSProperties}
            className={cn("grid grid-cols-[auto_1fr_auto] items-center gap-2 border border-solid border-line border-t-2 border-t-[color:var(--ec)] bg-base-2 px-[0.6875rem] py-[0.5625rem]", w.stars >= 3 && "bg-[color-mix(in_srgb,var(--ec)_12%,var(--bg-2))] [box-shadow:0_0_0_1px_color-mix(in_srgb,var(--ec)_40%,transparent)]", w.stars === 0 && "opacity-50")}
          >
            <MhAttributeIcon type={w.element} size={14} muted={w.stars === 0} />
            <span className="font-mono text-12/none font-semibold text-txt">{tAttribute(w.element)}</span>
            <MhStars value={w.stars} max={3} />
          </div>
        )
      })}
    </div>
  )
}

// ── status vulnerabilities ────────────────────────────────────────────────────
const STATUS_DEFS = MH_STATUS_KEYS.map((key) => ({ key }))
const EFF_LABEL = ["Inmune", "Bajo", "Medio", "Alto"]
export function MhStatusVulns({ statuses }: { statuses: Record<string, { eff: number }> }) {
  const tAttribute = useToolT("tools.mhwilds")
  return (
    <div className="flex flex-col gap-[0.3125rem]">
      {STATUS_DEFS.map((s) => {
        const eff = statuses[s.key]?.eff ?? 0
        return (
          <div key={s.key} className={cn("grid grid-cols-[auto_1fr_auto_auto] items-center gap-[0.5625rem] border border-solid border-line bg-base-2 px-2.5 py-[0.4375rem]", eff === 0 && "opacity-disabled")}>
            <MhAttributeIcon type={s.key} size={14} muted={eff === 0} />
            <span className="font-body text-12/none font-semibold">{tAttribute(s.key)}</span>
            <span className="inline-flex gap-[3px]">
              {[1, 2, 3].map((n) => (
                <i
                  key={n}
                  className={cn("h-[0.375rem] w-[0.875rem] [transform:skewX(-14deg)]", n > eff && "bg-line-2")}
                  style={n <= eff ? { background: attributeColor(s.key) } : undefined}
                />
              ))}
            </span>
            <span className={cn(CAPTION, "min-w-[2.625rem] text-right text-txt-dim")}>{EFF_LABEL[eff]}</span>
          </div>
        )
      })}
    </div>
  )
}

// ── hitzones ──────────────────────────────────────────────────────────────────
export interface MhHitzone {
  part: string
  sever: number
  blunt: number
  shot: number
  fire?: number
  water?: number
  thunder?: number
  ice?: number
  dragon?: number
  stun?: number
  weakest?: boolean
}
export function MhHitzoneScan({ hitzones }: { hitzones: MhHitzone[] }) {
  const ranked = hitzones
    .map((h) => {
      const best = Math.max(h.sever, h.blunt, h.shot)
      const bestType = h.sever >= h.blunt && h.sever >= h.shot ? "Corte" : h.blunt >= h.shot ? "Impacto" : "Disparo"
      return { part: h.part, best, bestType, weakest: h.weakest }
    })
    .sort((a, b) => b.best - a.best)
  const top = ranked[0]?.best || 1
  return (
    <div className="flex flex-col gap-[0.4375rem]">
      {ranked.map((r) => (
        <div key={r.part} className="grid grid-cols-[8.125rem_1fr_auto] items-center gap-[0.6875rem]">
          <span className={cn("truncate font-body text-12/[1.2] font-semibold", r.weakest ? "text-[color:var(--mh-bright)] [[data-theme=light]_&]:text-[color:var(--mh-ink)]" : "text-txt")}>{r.part}</span>
          <span className="h-3 overflow-hidden border border-solid border-line bg-base-deep">
            <i className="block h-full" style={{ width: (r.best / top) * 100 + "%", background: HZ_COLOR[hzTone(r.best)] }} />
          </span>
          <span className="whitespace-nowrap font-mono text-11/none font-semibold text-txt-muted [&_b]:text-txt">
            <b>{r.best}</b> · {r.bestType}
          </span>
        </div>
      ))}
    </div>
  )
}

const HZ_PHYS: [keyof MhHitzone, string, IconName][] = [["sever", "damageSlash", "sword"], ["blunt", "damageBlunt", "hammer"], ["shot", "damageShot", "target"]]
export function MhHitzoneTable({ hitzones }: { hitzones: MhHitzone[] }) {
  const tAttribute = useToolT("tools.mhwilds")
  const tBestiary = useToolT("tools.mhwilds.bestiary")
  const tCommon = useTranslations("common.bestiary")
  const iconLabel = (icon: React.ReactNode, text: React.ReactNode, title?: string) => (
    <span className="inline-flex items-center gap-1" title={title}>
      {icon}
      {text}
    </span>
  )
  const columns: DkColumn[] = [
    { key: "part", label: tCommon("part") },
    ...HZ_PHYS.map(([k, l, icon]): DkColumn => ({ key: String(k), align: "center", label: iconLabel(<Icon name={icon} size={11} />, tBestiary(l)) })),
    ...MH_WEAK_ORDER.map((el): DkColumn => ({
      key: el,
      align: "center",
      label: iconLabel(<MhAttributeIcon type={el} size={12} className="!inline-flex !h-3 !w-3" />, MH_ELEM[el].short, tAttribute(el)),
    })),
    { key: "stun", align: "center", label: iconLabel(<MhAttributeIcon type="stun" size={12} className="!inline-flex !h-3 !w-3" />, "KO", tAttribute("stun")) },
  ]
  const cell = (key: string, v: number | undefined, bold?: boolean) => (
    <td key={key} className="text-center">
      <span className="font-mono text-12 font-semibold" style={{ color: v ? HZ_TEXT[hzTone(v)] : "var(--dim)", fontWeight: bold ? 700 : undefined }}>
        {v || "—"}
      </span>
    </td>
  )
  return (
    <div className="w-full">
      <DkTable compact columns={columns} aria-label={tCommon("part")}>
        <tbody>
          {hitzones.map((h) => (
            <tr key={h.part} className={h.weakest ? "[&_td]:bg-[var(--mh-soft)] [&_th]:bg-[var(--mh-soft)]" : undefined}>
              <th scope="row">
                {h.weakest && <span className={cn("mr-1.5 text-10", MH_INK_TEXT_C)}>◆</span>}
                {h.part}
              </th>
              {HZ_PHYS.map(([k]) => cell(String(k), h[k] as number, hzTone(h[k] as number) === "great"))}
              {MH_WEAK_ORDER.map((el) => cell(el, h[el as keyof MhHitzone] as number | undefined))}
              {cell("stun", h.stun)}
            </tr>
          ))}
        </tbody>
      </DkTable>
      <div className="mt-[0.6875rem] flex flex-wrap gap-x-[0.875rem] gap-y-1.5 font-mono text-10/none text-txt-dim [&_i]:mr-1 [&_i]:inline-block [&_i]:h-2.5 [&_i]:w-2.5 [&_i]:align-[-1px]">
        <span>
          <i style={{ background: "#46e39a" }} /> ≥45 excelente
        </span>
        <span>
          <i style={{ background: "#8fd6a0" }} /> 30–44 bueno
        </span>
        <span>
          <i style={{ background: "var(--warn)" }} /> 15–29 flojo
        </span>
        <span>
          <i style={{ background: "var(--line-2)" }} /> &lt;15 rebota
        </span>
      </div>
    </div>
  )
}

// ── drops ─────────────────────────────────────────────────────────────────────
export function MhDropChance({ chance, rare }: { chance: number; rare?: boolean }) {
  const tBestiary = useToolT("tools.mhwilds.bestiary")
  const band = rare ? "rare" : chance >= 40 ? "hi" : chance >= 18 ? "mid" : "low"
  const col = { hi: "var(--ok)", mid: "var(--warn)", low: "var(--bad)", rare: "var(--rar8)" }[band]
  return (
    <span className="inline-flex min-w-[6rem] items-center gap-[0.4375rem]" title={tBestiary("dropChancePct", { chance })}>
      <span className="h-[0.4375rem] flex-1 overflow-hidden border border-solid border-line bg-base-deep">
        <i className="block h-full" style={{ width: Math.max(6, Math.min(100, chance)) + "%", background: col }} />
      </span>
      <span className="min-w-[1.875rem] text-right font-mono text-11/none font-bold" style={{ color: col }}>
        {chance}%
      </span>
    </span>
  )
}

// `labelKey`, not a literal: these resolve against `mhwilds.bestiary` in the
// component. A module-scope t() would freeze whichever locale loaded first.
const DROP_TYPES: Record<string, { labelKey: string; icon: IconName }> = {
  carve: { labelKey: "dropCarve", icon: "sword" },
  reward: { labelKey: "dropReward", icon: "gift" },
  break: { labelKey: "dropBreak", icon: "hammer" },
  investigation: { labelKey: "investigation", icon: "compass" },
  track: { labelKey: "dropTrack", icon: "target" },
}
export interface MhRewardItem extends MhwildsItemAssetReference {
  name: string
  rarity: number
}
export interface MhReward {
  item: MhRewardItem
  conditions: { type: string; rank?: string; chance: number; quantity: number; subtype?: string }[]
}

function MhRewardIcon({ item, className = "h-7 w-7" }: { item: MhRewardItem; className?: string }) {
  const imageSrc = useMhwildsItemAsset(item)
  const [imageFailed, setImageFailed] = React.useState(false)

  React.useEffect(() => setImageFailed(false), [imageSrc])

  return (
    <span className={cn("grid flex-none place-items-center", className)} aria-hidden="true">
      {imageSrc && !imageFailed ? (
        <img
          src={imageSrc}
          alt=""
          width={28}
          height={28}
          draggable={false}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain p-0.5"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span
          className="h-[0.6875rem] w-[0.6875rem] rotate-45 border border-solid"
          style={{ borderColor: `var(--rar${item.rarity})`, background: `var(--rar${item.rarity})` }}
        />
      )}
    </span>
  )
}

export function MhDropTable({ rewards }: { rewards: MhReward[] }) {
  const tCommon = useTranslations("common.bestiary")
  const tBestiary = useToolT("tools.mhwilds.bestiary")
  const rows: { item: MhRewardItem; cond: MhReward["conditions"][number]; rare: boolean }[] = []
  rewards.forEach((r) => r.conditions.forEach((c) => rows.push({ item: r.item, cond: c, rare: r.item.rarity >= 7 })))
  rows.sort((a, b) => b.cond.chance - a.cond.chance)
  return (
    <div className="flex flex-col gap-[0.3125rem]">
      {rows.map((row, i) => {
        const meta = DROP_TYPES[row.cond.type]
        // Unknown drop types fall back to the raw API value, which is data, not chrome.
        const dt = meta
          ? { label: tBestiary(meta.labelKey), icon: meta.icon }
          : { label: row.cond.type, icon: "gift" as IconName }
        return (
          <div
            key={i}
            className={cn("grid grid-cols-[minmax(0,1.5fr)_auto_auto_minmax(6rem,0.8fr)] items-center gap-3 border border-solid border-line bg-base-2 px-[0.6875rem] py-2", row.rare && "bg-[color-mix(in_srgb,var(--rar8)_6%,var(--bg-2))]")}
          >
            <span className="flex min-w-0 items-center gap-2">
              <MhRewardIcon item={row.item} />
              <span className="truncate font-body text-13 text-txt">{row.item.name}</span>
              <MhRarity rarity={row.item.rarity} />
              {row.rare && <span className="text-12 text-[color:var(--rar8)]" title={tCommon("rareMaterial")}>★</span>}
            </span>
            <span className={cn(CAPTION, "inline-flex items-center gap-[0.3125rem] whitespace-nowrap text-txt-muted")}>
              <Icon name={dt.icon} size={11} />
              {dt.label}
              {row.cond.subtype ? " · " + row.cond.subtype : ""}
            </span>
            <span className="font-mono text-12/none font-bold text-txt">×{row.cond.quantity}</span>
            <MhDropChance chance={row.cond.chance} rare={row.rare} />
          </div>
        )
      })}
    </div>
  )
}

export interface MhBreak {
  part: string
  impact: number
  effect: string
  unlocks?: MhRewardItem[]
}
export function MhBreakPanel({ breaks }: { breaks: MhBreak[] }) {
  return (
    <div className="grid gap-2.5 [grid-template-columns:repeat(auto-fit,minmax(15rem,1fr))]">
      {breaks.map((b, i) => (
        <div key={i} className="border border-solid border-line border-t-2 border-t-[color:var(--mh)] bg-panel px-[0.8125rem] py-3">
          <div className="mb-[0.4375rem] flex items-center justify-between gap-2">
            <span className="font-display text-13/none font-bold uppercase not-italic tracking-text">{b.part}</span>
            <span className="inline-flex gap-[3px]">
              {[1, 2, 3].map((n) => (
                <i key={n} className={cn("h-3 w-[0.375rem] [transform:skewX(-12deg)]", n <= b.impact ? "bg-[color:var(--mh)]" : "bg-line-2")} />
              ))}
            </span>
          </div>
          <div className="font-body text-12/[1.45] text-txt-muted">{b.effect}</div>
          {b.unlocks && b.unlocks.length > 0 && (
            <div className="mt-[0.5625rem] flex flex-wrap gap-[0.3125rem]">
              {b.unlocks.map((it) => (
                <span key={it.name} style={{ "--rc": `var(--rar${it.rarity})` } as React.CSSProperties} className="inline-flex items-center gap-1.5 border border-solid border-line bg-base-2 px-2 py-1 font-body text-11 text-txt">
                  <MhRewardIcon item={it} className="h-5 w-5" />
                  {it.name}
                </span>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ── strategy ──────────────────────────────────────────────────────────────────
export function MhStatBlock({ items }: { items: { icon?: IconName; label: string; value: React.ReactNode }[] }) {
  return (
    <div className="flex flex-col">
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-[auto_1fr] items-baseline gap-3 border-b border-dashed border-line py-2 last:border-b-0">
          <span className={cn(CAPTION_11, "inline-flex items-center gap-1.5 text-txt-dim")}>
            {it.icon && <Icon name={it.icon} size={12} />}
            {it.label}
          </span>
          <span className="text-right font-body text-13/[1.3] font-semibold text-txt">{it.value}</span>
        </div>
      ))}
    </div>
  )
}

export function MhDangerCard({ danger }: { danger: { name: string; tell: string; counter: string } }) {
  const tCommon = useTranslations("common.bestiary")
  return (
    <div className="border border-solid border-line border-l-[3px] border-l-[color:var(--bad)] bg-base-2 px-[0.8125rem] py-[0.6875rem]">
      <div className="mb-2 flex items-center gap-[0.4375rem] font-display text-13/[1.2] font-bold uppercase not-italic tracking-text text-[color:var(--bad)]">
        <Icon name="alert" size={13} />
        {danger.name}
      </div>
      <div className="mt-[0.3125rem] pl-0.5 font-body text-12/[1.45] text-txt-muted">
        <span className={cn(CAPTION, "mr-[0.4375rem] inline-block text-txt-dim")}>{tCommon("warning")}</span>
        {danger.tell}
      </div>
      <div className="mt-[0.3125rem] pl-0.5 font-body text-12/[1.45] text-txt">
        <span className={cn(CAPTION, "mr-[0.4375rem] inline-block", MH_INK_TEXT_C)}>{tCommon("response")}</span>
        {danger.counter}
      </div>
    </div>
  )
}

export function MhRelGear({ icon, name, meta, imageSrc, onClick }: { icon: IconName; name: string; meta?: string; imageSrc?: string | null; onClick?: () => void }) {
  const [imageFailed, setImageFailed] = React.useState(false)

  React.useEffect(() => setImageFailed(false), [imageSrc])

  return (
    <button type="button" onClick={onClick} disabled={!onClick} className="grid w-full grid-cols-[2rem_1fr_auto] items-center gap-[0.6875rem] border border-solid border-line bg-base-2 px-[0.6875rem] py-[0.5625rem] text-left transition-[border-color,background] duration-fast hover:border-line-2 hover:bg-panel-2 disabled:cursor-default focus-edge">
      <span className="grid size-control-sm place-items-center border border-solid border-[color:var(--mh-line)] bg-[var(--mh-soft)] text-[color:var(--mh-bright)]">
        {imageSrc && !imageFailed ? (
          <img src={imageSrc} alt="" aria-hidden="true" width={34} height={34} draggable={false} className="h-full w-full object-contain p-0.5" onError={() => setImageFailed(true)} />
        ) : (
          <Icon name={icon} size={15} />
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-body text-13/[1.2] font-semibold">{name}</span>
        {meta && <span className="block truncate font-mono text-10/[1.3] text-txt-dim">{meta}</span>}
      </span>
      {onClick && <Icon name="chevronRight" size={15} className="text-txt-dim" />}
    </button>
  )
}

// ── generic tabs + ailment + neutral tag ─────────────────────────────────────
export function MhTabs({ tabs, value, onChange }: { tabs: { id: string; label: string; icon?: IconName; count?: number }[]; value: string; onChange: (id: string) => void }) {
  return (
    <span className={MH_HUE_SCOPE}>
      <Seg
        size="sm"
        value={value}
        onChange={onChange}
        options={tabs.map((t) => ({
          value: t.id,
          count: t.count,
          label: (
            <>
              {t.icon && <Icon name={t.icon} size={14} />}
              <span>{t.label}</span>
            </>
          ),
        }))}
      />
    </span>
  )
}

export function MhAilmentTag({ id }: { id: string }) {
  const tAttribute = useToolT("tools.mhwilds")
  const key = normalizeAttributeKey(id)
  const known = MH_AILMENT_KEYS.includes(key)
  if (!known) return null
  return (
    <span style={{ "--ac": attributeColor(key) } as React.CSSProperties} className="inline-flex flex-wrap items-center gap-1.5 border border-solid border-line border-l-2 border-l-[color:var(--ac)] bg-base-2 px-[0.5625rem] py-[0.3125rem] font-body text-11/[1.3] font-semibold">
      <MhAttributeIcon type={key} size={13} />
      {tAttribute(key)}
    </span>
  )
}

export function MhTag2({ icon, children, tone }: { icon?: IconName; children: React.ReactNode; tone?: "good" }) {
  return (
    <span className={tone === "good" ? MH_HUE_SCOPE : "contents"}>
      <Badge tone={tone === "good" ? "accent" : "neutral"} className="normal-case tracking-text">
        {icon && <Icon name={icon} size={11} />}
        {children}
      </Badge>
    </span>
  )
}
