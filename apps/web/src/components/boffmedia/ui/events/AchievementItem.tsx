"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "@boffmedia/ui"
import { useFormat } from "@boffmedia/ui/useFormat"
import { achievementIcon, rarityVars } from "./events-util"
import { RarityTag } from "./RarityTag"

export interface AchievementLike {
  id: number
  name: string
  description?: string | null
  points: number
  itemType?: string | null
  category?: string | null
  rarity?: string | null
  eventId?: number | null
  eventName?: string | null
  // ── Per-viewer state. Undefined = nobody is signed in (or it is unknown):
  //    the row renders neutral, neither earned nor locked. ───────────────────
  /** The viewer has it (`true`) or not yet (`false`). */
  earned?: boolean
  /** When the viewer earned it. */
  earnedDate?: string | null
  /** The viewer's progress towards it, when the event tracks a count. */
  progress?: { current: number; max: number } | null
  /** [deferred] Global % of users that own it (drives the rarity bar). */
  globalPct?: number | null
}

export function AchievementItem({
  achievement: a,
  showEvent,
}: {
  achievement: AchievementLike
  /** Adds «Cómo conseguirlo: participa en <evento>» — off on the event's own page. */
  showEvent?: boolean
}) {
  const t = useTranslations("logros")
  const { date } = useFormat()
  const rarity = (a.rarity || "").toLowerCase()
  const metal = rarityVars(rarity)
  const isMedal = a.itemType === "medal"
  const icon = achievementIcon(a.category, a.itemType)
  const earned = a.earned === true
  const locked = a.earned === false
  const prog = a.progress && a.progress.max > 1 && !earned ? a.progress : null
  const pct = prog ? Math.max(0, Math.min(100, Math.round((prog.current / prog.max) * 100))) : 0

  return (
    <div
      style={(metal ?? (earned ? { "--rc": "var(--accent)", "--rs": "var(--accent-soft)" } : { "--rc": "var(--txt-muted)", "--rs": "transparent" })) as React.CSSProperties}
      className={cn(
        "flex items-start gap-4 border border-solid px-[1.125rem] py-4",
        "cut-tag cut-tag-edge [--cut-tag:10px] transition-colors duration-[140ms]",
        earned
          ? "border-accent-line border-l-4 border-l-accent bg-[linear-gradient(100deg,var(--accent-soft),var(--panel)_60%)] [--cut-line:var(--accent-line)]"
          : locked
            ? "border-dashed border-line-2 border-l-[3px] border-l-line-2 bg-base [--cut-line:var(--line-2)] hover:bg-panel"
            : cn("border-line border-l-[color:var(--rc)] bg-panel [--cut-line:var(--line)] hover:bg-panel-2", isMedal ? "border-l-4" : "border-l-[3px]"),
      )}
    >
      <span
        className={cn(
          "relative grid h-[3.25rem] w-[3.25rem] flex-none place-items-center border cut-seal cut-seal-edge [--cut:9px]",
          locked
            ? "border-dashed border-line-2 bg-transparent text-txt-dim [--cut-line:var(--line-2)]"
            : earned
              ? // The tier's metal, not the accent: the card rail already says «yours»,
                // the seal says what it is worth.
                "border-solid border-[color:var(--rc)] bg-[color:var(--rs)] text-[color:var(--rc)] [--cut-line:var(--rc)]"
              : "border-solid border-[color:color-mix(in_srgb,var(--rc)_40%,var(--line-2))] bg-[color-mix(in_srgb,var(--rc)_14%,transparent)] text-[color:var(--rc)] [--cut-line:color-mix(in_srgb,var(--rc)_40%,var(--line-2))]",
        )}
      >
        <Icon name={icon} size={24} />
        {locked && (
          <span className="absolute -bottom-1 -right-1 grid h-[1.125rem] w-[1.125rem] place-items-center border border-solid border-line-2 bg-panel text-txt-dim">
            <Icon name="lock" size={11} />
          </span>
        )}
        {earned && (
          <span className="absolute -bottom-1 -right-1 grid h-[1.125rem] w-[1.125rem] place-items-center border border-solid border-accent bg-accent text-accent-ink">
            <Icon name="check" size={11} />
          </span>
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <h3 className={cn("min-w-0 text-18/[1.1] [overflow-wrap:anywhere]", locked ? "text-txt-muted" : "text-txt")}>{a.name}</h3>
          {isMedal && (
            <span className="inline-flex items-center gap-1 font-mono text-9/none font-semibold uppercase tracking-caps text-[color:var(--rc)]">
              <Icon name="star" size={11} />
              {t("item.medal")}
            </span>
          )}
          {rarity && <RarityTag rarity={rarity} size="sm" />}
          <span className={cn("ml-auto flex-none font-mono text-13/none font-semibold", locked ? "text-txt-muted" : "text-accent")}>
            {a.points}
            <small className="ml-0.5 text-10 text-txt-muted">{t("item.pts")}</small>
          </span>
        </div>
        {a.description && <p className="mt-1.5 font-body text-14/[1.5] text-txt-muted text-pretty">{a.description}</p>}

        {earned ? (
          <div className="mt-3 inline-flex items-center gap-1.5 border border-solid border-accent-line bg-accent-soft px-2 py-1 font-mono text-10/none font-semibold uppercase tracking-caps text-accent-bright">
            <Icon name="check" size={12} />
            {a.earnedDate ? t("item.earned", { date: date(a.earnedDate, { day: "numeric", month: "short", year: "numeric" }) }) : t("item.earnedNoDate")}
          </div>
        ) : prog ? (
          <div className="mt-3 grid max-w-[17.5rem] gap-1.5">
            <span className="font-mono text-10/none uppercase tracking-caps text-txt-muted">
              {t("item.progress", { current: prog.current, max: prog.max })}
            </span>
            <span
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={prog.max}
              aria-valuenow={prog.current}
              aria-label={t("item.progress", { current: prog.current, max: prog.max })}
              className="block h-[0.3125rem] overflow-hidden border border-solid border-line bg-base"
            >
              <i className="block h-full bg-accent" style={{ width: `${pct}%` }} />
            </span>
          </div>
        ) : locked ? (
          <div className="mt-3 inline-flex items-center gap-1.5 font-mono text-10/none font-medium uppercase tracking-caps text-txt-dim">
            <Icon name="lock" size={12} />
            {t("item.pending")}
          </div>
        ) : a.globalPct != null ? (
          <div className="mt-3 grid max-w-[17.5rem] gap-1.5">
            <span className="font-mono text-10/none uppercase tracking-caps text-txt-dim">{t("item.ownedBy", { pct: a.globalPct })}</span>
            <span className="block h-[0.3125rem] overflow-hidden border border-solid border-line bg-base">
              <i className="block h-full bg-[color:var(--rc)]" style={{ width: `${Math.max(0, Math.min(100, a.globalPct))}%` }} />
            </span>
          </div>
        ) : null}

        {showEvent && a.eventName && !earned && (
          a.eventId ? (
            <Link
              href={`/eventos/${a.eventId}`}
              className="group/how mt-2.5 flex w-fit max-w-full items-center gap-1.5 font-body text-13/[1.35] text-txt-muted no-underline transition-colors duration-[140ms] hover:text-txt focus-ring"
            >
              <Icon name="calendar" size={13} className="flex-none text-accent" />
              <span className="min-w-0">
                {t.rich("item.howTo", {
                  event: a.eventName,
                  b: (chunks) => <b className="font-semibold text-txt group-hover/how:text-accent-bright">{chunks}</b>,
                })}
              </span>
              <Icon name="arrow" size={12} className="flex-none" />
            </Link>
          ) : (
            <p className="mt-2.5 flex items-center gap-1.5 font-body text-13/[1.35] text-txt-muted">
              <Icon name="calendar" size={13} className="flex-none text-accent" />
              <span className="min-w-0">
                {t.rich("item.howTo", { event: a.eventName, b: (chunks) => <b className="font-semibold text-txt">{chunks}</b> })}
              </span>
            </p>
          )
        )}
        {showEvent && a.eventName && earned && a.eventId && (
          <Link
            href={`/eventos/${a.eventId}`}
            className="ml-3 inline-flex items-center gap-1.5 font-mono text-10/none font-medium uppercase tracking-caps text-txt-dim no-underline transition-colors duration-[140ms] hover:text-accent-bright focus-ring"
          >
            {a.eventName}
            <Icon name="arrow" size={11} />
          </Link>
        )}
      </div>
    </div>
  )
}
