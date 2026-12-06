"use client"

import * as React from "react"
import { useNsT, type Translate } from "../i18n"
import { cn } from "../cn"
import { Badge, CAPTION, Icon, type Tone } from "../primitives"

export type DkLiveStatus = "live" | "playing" | "pending" | "final" | "soon" | "done"

export interface DkLiveBadge {
  key: string
  tone: Tone
  live?: true
  dot?: true
}

/** Status -> Badge props. Exported so tests read the same table the component reads. */
export const DK_LIVE_BADGE: Record<DkLiveStatus, DkLiveBadge> = {
  live: { key: "dkLive.live", tone: "accent", live: true, dot: true },
  playing: { key: "dkLive.playing", tone: "warn", dot: true },
  pending: { key: "dkLive.pending", tone: "info" },
  soon: { key: "dkLive.soon", tone: "info" },
  final: { key: "dkLive.final", tone: "neutral" },
  done: { key: "dkLive.done", tone: "neutral" },
}

/** live / playing / pending / final / soon / done status pill, drawn by `Badge`.
 *  An omitted status is `live`; an unknown one renders neutral (`final`), never live. `size` is accepted for call-site
 *  compatibility and ignored: both sizes render the md Badge (sm was 8px text,
 *  below the caption floor). */
export function DkLive({ status = "live", label, size: _size }: { status?: string; label?: React.ReactNode; size?: "sm" | "md" }) {
  const t = useNsT("common")
  const spec = DK_LIVE_BADGE[status as DkLiveStatus] ?? DK_LIVE_BADGE.final
  return (
    <Badge tone={spec.tone} live={spec.live} dot={spec.dot}>
      {label != null ? label : t(spec.key)}
    </Badge>
  )
}

function dkRelTime(ms: number, t: Translate): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000))
  if (s < 5) return t("dkLive.justNow")
  if (s < 60) return t("dkLive.secondsAgo", { seconds: s })
  const m = Math.round(s / 60)
  if (m < 60) return t("dkLive.minutesAgo", { minutes: m })
  return t("dkLive.hoursAgo", { hours: Math.round(m / 60) })
}

// «updated N ago», auto-ticking + manual refresh. Mirrors `.dk-updated`.
export function DkUpdated({ updatedAt, live = false, onRefresh }: { updatedAt: number; live?: boolean; onRefresh?: () => void }) {
  const t = useNsT("common")
  const [, force] = React.useState(0)
  React.useEffect(() => {
    if (!live) return undefined
    const id = setInterval(() => force((n) => n + 1), 1000)
    return () => clearInterval(id)
  }, [live])
  return (
    <span className={cn("inline-flex items-center gap-[0.4375rem] whitespace-nowrap text-txt-dim", CAPTION)}>
      {live && <Icon name="refresh" size={13} className="animate-[bm-spin_2.6s_linear_infinite] text-ok motion-reduce:animate-none" />}
      <span suppressHydrationWarning className="normal-case">{dkRelTime(updatedAt, t)}</span>
      {onRefresh && (
        <button type="button" onClick={onRefresh} aria-label={t("dkLive.refreshNow")} className="grid size-6 cursor-pointer place-items-center border-0 bg-transparent text-txt-dim hover:text-accent-bright focus-ring">
          <Icon name="refresh" size={13} />
        </button>
      )}
    </span>
  )
}
