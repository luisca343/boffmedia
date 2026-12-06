import * as React from "react"
import { cn } from "../cn"
import { Badge, CAPTION, Icon, Progress, type Tone } from "../primitives"
import { useGiveawaysT } from "./i18n"
import { srtSourceMeta, srtPrizeMeta, type SrtPrizeType, type SrtSourceKey, type SrtStatus, type SrtStatusKey, type SrtOrganizerData } from "./giveaways-util"

// The giveaway atoms: status chip (4 lifecycle states), organizer seal, source
// tag, prize-type pill and the weighted ticket meter. Prefix srt- in sorteos.css.

/** Lifecycle state -> Badge tone. Static dot on the two "in progress" states
 *  (open, drawing); the solid live badge stays reserved for real live draws. */
export const SRT_STATUS_BADGE: Record<SrtStatusKey, { tone: Tone; dot?: true }> = {
  active: { tone: "ok", dot: true },
  upcoming: { tone: "info" },
  ended: { tone: "warn", dot: true },
  announced: { tone: "accent" },
}

export function SrtStatusChip({ status, size }: { status: SrtStatus; size?: "lg" }) {
  const t = useGiveawaysT()
  const key: SrtStatusKey = status.key && SRT_STATUS_BADGE[status.key] ? status.key : "upcoming"
  const { tone, dot } = SRT_STATUS_BADGE[key]
  return (
    <Badge tone={tone} dot={dot} size={size === "lg" ? "lg" : "md"}>
      {t(`status.${key}.label`)}
    </Badge>
  )
}

const ORG_SEAL: Record<string, string> = {
  boffmedia: "bg-accent text-accent-ink",
  streamer: "bg-[#9146ff] text-white",
  comunidad: "border border-solid border-line-2 bg-panel-2 text-txt",
}

export function SrtOrganizer({ organizer }: { organizer: SrtOrganizerData }) {
  const t = useGiveawaysT()
  const o = organizer || ({} as SrtOrganizerData)
  return (
    <span className="inline-flex items-center gap-2 font-mono text-11/none font-semibold tracking-display text-txt-muted">
      <span className={cn("grid h-6 w-6 flex-none place-items-center font-display text-11/none font-bold cut-seal seal-4", ORG_SEAL[o.kind] || ORG_SEAL.boffmedia)}>{o.avatar || "B"}</span>
      {t("by")} <b className="font-bold text-txt">{o.name}</b>
    </span>
  )
}

export function SrtSourceTag({ source }: { source: SrtSourceKey }) {
  const t = useGiveawaysT()
  const m = srtSourceMeta(source)
  return (
    <span className={cn("inline-flex h-6 items-center gap-[0.4375rem] whitespace-nowrap border border-solid border-line-2 px-[0.5625rem] text-txt-muted", CAPTION)}>
      <Icon name={m.icon} size={12} className={source === "twitch" ? "text-[#9146ff]" : "text-info"} />
      {t(`source.${source}.label`)}
    </span>
  )
}

export function SrtPrizeTag({ type, winners }: { type: SrtPrizeType; winners?: number }) {
  const t = useGiveawaysT()
  const m = srtPrizeMeta(type)
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 border border-solid border-accent-line bg-accent-soft px-2 text-accent", CAPTION)}>
      <Icon name={m.icon} size={12} />
      {t(`prize.${type}.label`)}
      {winners && winners > 1 ? ` · ${winners} ${t("winner", { count: winners })}` : ""}
    </span>
  )
}

export function SrtTicketMeter({ tickets, max, odds, label }: { tickets: number; max: number; odds?: number | null; label?: string }) {
  const t = useGiveawaysT()
  const pct = max ? Math.min(100, (tickets / max) * 100) : 0
  return (
    <div className="block">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <span className={cn(CAPTION, "text-txt-muted")}>{label ?? t("yourTickets")}</span>
        <span className="font-display text-22/none font-extrabold italic text-accent">
          {tickets}
          <small className="ml-1 font-mono text-10/none font-medium not-italic tracking-display text-txt-muted">/ {max}</small>
        </span>
      </div>
      <Progress value={pct} aria-label={label ?? t("yourTickets")} />
      {odds != null && (
        <div className="mt-[0.4375rem] font-mono text-10/[1.4] font-medium tracking-display text-txt-dim">
          {t("estimatedProbability")} <b className="text-txt">{odds < 0.1 ? "<0,1" : odds.toFixed(1)}%</b> · {t("weightedByTickets")}
        </div>
      )}
    </div>
  )
}
