"use client"

import * as React from "react"
import { useVgcT } from "../../../i18n";
import { cn } from "@boffmedia/ui/cn"
import { CAPTION, Chip, Icon, Panel, type IconName, type Tone } from "@boffmedia/ui"
import { DkSprite } from "@boffmedia/ui/datakit"
import { spriteUrl, handleSpriteError } from "../../../tracker-core/types"
import type { MatchResult, MatchSlot, OutcomeTag, SlotRole } from "../../../tracker-core/types"

// ─── formatting ────────────────────────────────────────────────────────────────
export function trFmtTime(ts: number) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
}
export function trFmtDate(ts: number) {
  return new Date(ts).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
}

// ─── roles ─────────────────────────────────────────────────────────────────────
export const TR_ROLE_ORDER: Record<SlotRole, number> = { lead1: 0, lead2: 1, back1: 2, back2: 3, unknown: 4 }
export function sortSlotsByRole(slots: MatchSlot[]): MatchSlot[] {
  return [...slots].sort((a, b) => TR_ROLE_ORDER[a.role] - TR_ROLE_ORDER[b.role])
}

/** Outcome-tag -> status tone (skill ok, misplay bad, luck warn, a disconnect is nobody's call: neutral). */
export const TR_OUTCOME_TONE: Record<OutcomeTag, Tone> = {
  skill: "ok",
  misplay: "bad",
  luck: "warn",
  disconnect: "neutral",
}
/** Result -> status tone for the W / L / D pick chips. */
export const TR_RESULT_TONE: Record<MatchResult, Tone> = { win: "ok", loss: "bad", draw: "warn" }
export const TR_OUTCOME_ORDER: OutcomeTag[] = ["skill", "misplay", "luck", "disconnect"]

// ─── sprite (name → showdown url) ────────────────────────────────────────────────
export function TrSprite({ name, size = 26, dim, title }: { name: string | null; size?: number; dim?: boolean; title?: string }) {
  return (
    <DkSprite
      src={name ? spriteUrl(name) : undefined}
      alt={name ?? "?"}
      title={title ?? name ?? undefined}
      size={size}
      dim={dim}
      onError={handleSpriteError}
    />
  )
}

// ─── W / L / D result badge ──────────────────────────────────────────────────────
const RES_STYLE: Record<string, { bg: string; fg: string; extra?: string }> = {
  win: { bg: "bg-ok", fg: "text-[#06240f]" },
  loss: { bg: "bg-bad", fg: "text-[#2b060a]" },
  draw: { bg: "bg-warn", fg: "text-[#2b1d02]" },
  none: { bg: "bg-panel-2", fg: "text-txt-dim", extra: "border border-solid border-line-2 cut-tag-edge [--cut-line:var(--line-2)]" },
}

export function TrResult({ result, size = 28 }: { result?: MatchResult; size?: number }) {
  const t = useVgcT("tracker")
  const kind = result ?? "none"
  const label =
    result === "win" ? t("result.winShort") : result === "loss" ? t("result.lossShort") : result === "draw" ? t("result.drawShort") : "—"
  const aria =
    result === "win" ? t("result.win") : result === "loss" ? t("result.loss") : result === "draw" ? t("result.draw") : t("result.none")
  const s = RES_STYLE[kind]
  return (
    <span
      aria-label={aria}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }}
      className={cn("cut-tag chamfer-8", "inline-grid flex-none place-items-center font-mono font-extrabold", s.bg, s.fg, s.extra)}
    >
      {label}
    </span>
  )
}

// ─── brought / preview sprite row ────────────────────────────────────────────────
export function TrBrought({ slots, size = 24, mode = "brought" }: { slots: MatchSlot[]; size?: number; mode?: "brought" | "preview" }) {
  const t = useVgcT("tracker")
  let list = sortSlotsByRole(slots).filter((s) => s.speciesId)
  if (mode === "brought") list = list.filter((s) => s.role !== "unknown")
  if (!list.length) return null
  return (
    <span className="inline-flex items-center gap-px">
      {list.map((s) => (
        <TrSprite
          key={s.slotIndex}
          name={s.speciesName}
          size={size}
          dim={s.role === "unknown"}
          title={`${s.speciesName} · ${t(`roles.${s.role}`)}`}
        />
      ))}
    </span>
  )
}

// ─── section panel (tr-panel) ────────────────────────────────────────────────────
export function TrPanel({
  title,
  icon,
  right,
  children,
  className,
}: {
  title: React.ReactNode
  icon?: IconName
  right?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <Panel
      title={title}
      media={icon ? <Icon name={icon} size={14} className="text-accent" /> : undefined}
      aside={right}
      className={cn("min-w-0", className)}
      bodyClassName="px-4 py-3"
    >
      {children}
    </Panel>
  )
}

// ─── pick chip: the one result / outcome button ─────────────────────────────────
/** A pressed-or-not choice in a result row. `tone` is the status the selected
 *  state takes (win ok, loss bad, draw / outcome warn); an unselected chip is plain. */
export function TrPickChip({
  selected,
  tone,
  onClick,
  children,
  className,
}: {
  selected: boolean
  tone?: Tone
  onClick: () => void
  children: React.ReactNode
  className?: string
}) {
  return (
    <Chip selected={selected} tone={tone} size="sm" onClick={onClick} className={className}>
      {children}
    </Chip>
  )
}

// ─── small mono sub-label (tr-sub) ───────────────────────────────────────────────
export function TrSub({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn(CAPTION, "mb-2 block text-txt-dim", className)}>
      {children}
    </span>
  )
}

// ─── empty note line (tr-none) ───────────────────────────────────────────────────
export function TrNone({ children }: { children: React.ReactNode }) {
  return <p className="m-0 py-1 font-mono text-12 leading-[1.5] text-txt-dim">{children}</p>
}

// ─── header input styles (underline variant) ─────────────────────────────────────
export const HDR_INPUT_UNDERLINE = 'border-0 border-b border-solid border-line-2 bg-transparent font-body text-txt outline-none transition-[border-color] placeholder:text-txt-dim focus:border-accent'
