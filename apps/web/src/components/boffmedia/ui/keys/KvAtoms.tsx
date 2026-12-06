"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Badge, CAPTION, CAPTION_11, Icon } from "@boffmedia/ui"
import { KEY_STATUS, statusBadge } from "@/components/boffmedia/ui/events/status-map"
import { useFormat } from "@boffmedia/ui/useFormat"
import { kvCapsuleArt, kvHeaderArt, kvPlatformMeta, kvReviewColor, kvViaIcon, type KvPlatform, type KvViaKey } from "./keys-util"

const ART_FB = "grid h-full w-full place-items-center text-line-2 [background:repeating-linear-gradient(-45deg,var(--bg-2)_0_10px,var(--panel-2)_10px_20px)]"

// Steam art with a striped fallback. Fills its parent (which sets the aspect).
export function KvArt({ appid, name, kind = "header", src }: { appid?: number; name: string; kind?: "header" | "capsule"; src?: string }) {
  const [err, setErr] = React.useState(false)
  const url = src || (appid != null ? (kind === "capsule" ? kvCapsuleArt(appid) : kvHeaderArt(appid)) : "")
  return (
    <div className="relative h-full w-full overflow-hidden bg-base-2">
      {!err && url ? (
        <img src={url} alt={name} loading="lazy" onError={() => setErr(true)} className="block h-full w-full object-cover" />
      ) : (
        <div className={cn("relative", ART_FB)}>
          <Icon name="gamepad" size={34} />
          <small className={cn(CAPTION, "absolute bottom-2.5 text-txt-dim")}>{name}</small>
        </div>
      )}
    </div>
  )
}

export function KvStatus({ given }: { given?: boolean }) {
  const t = useTranslations("common.keys")
  return (
    <Badge {...statusBadge(KEY_STATUS[given ? "given" : "available"])}>
      <Icon name={given ? "check" : "bookmark"} size={12} aria-hidden />
      {given ? t("given") : t("available")}
    </Badge>
  )
}

export function KvVia({ via, sm }: { via: KvViaKey; sm?: boolean }) {
  const t = useTranslations("common.keys")
  const icon = kvViaIcon(via)
  return (
    <Badge tone={via === "sorteo" ? "accent" : "info"}>
      <Icon name={icon} size={12} className="flex-none" aria-hidden />
      {sm ? t(`via.${via}.short`) : t(`via.${via}.label`)}
    </Badge>
  )
}

export function KvReview({ score, count, sm }: { score: number; count?: number; sm?: boolean }) {
  const t = useTranslations("common.keys")
  const { number } = useFormat()
  const color = kvReviewColor(score)
  return (
    <div className="flex items-center gap-2.5">
      <span className={cn("flex-none font-display font-extrabold italic tabular-nums", sm ? "text-13/none" : "text-15/none")} style={{ color }}>
        {score}%
      </span>
      <span className="h-1.5 min-w-[3.75rem] flex-1 overflow-hidden border border-solid border-line bg-panel-2">
        <span className="block h-full transition-[width] duration-med" style={{ width: score + "%", background: color }} />
      </span>
      {count != null && <span className="flex-none font-mono text-11 font-medium leading-none tracking-text text-txt-dim">{t("reviewsCount", { count: number(count) })}</span>}
    </div>
  )
}

export function KvTags({ tags, max }: { tags: string[]; max?: number }) {
  const list = max ? tags.slice(0, max) : tags
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((t) => (
        <span key={t} className={cn(CAPTION, "border border-solid border-line-2 bg-panel-2 px-2 py-[0.3125rem] text-txt-muted")}>
          {t}
        </span>
      ))}
      {max && tags.length > max && <span className={cn(CAPTION, "border border-solid border-line-2 bg-panel-2 px-2 py-[0.3125rem] text-txt-muted")}>+{tags.length - max}</span>}
    </div>
  )
}

export function KvPlatforms({ platforms }: { platforms: KvPlatform[] }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {(platforms || []).map((p) => {
        const m = kvPlatformMeta(p)
        return (
          <span key={p} title={m.label} className="grid h-[1.625rem] w-[1.625rem] place-items-center border border-solid border-line-2 bg-panel-2 text-txt-muted">
            <Icon name={m.icon} size={13} />
          </span>
        )
      })}
    </span>
  )
}
