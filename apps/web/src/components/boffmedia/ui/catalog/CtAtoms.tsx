"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Badge, CAPTION_11, Icon, Menu, TONE_STYLE, cn } from "@boffmedia/ui"
import { CT_STATUS, CT_STATUS_ORDER, CtStore, clampStars, starKeyValue, useCtStatus, type CtStatusKey } from "./catalog-util"

// Catálogo atoms: half-star rating, status pill, status menu + log button.


export function CtStars({ value = 0, onChange, size = 16, count, "aria-label": ariaLabel }: { value?: number; onChange?: (v: number) => void; size?: number; count?: React.ReactNode; "aria-label"?: string }) {
  const t = useTranslations("common.catalog")
  const [hover, setHover] = React.useState(0)
  const interactive = !!onChange
  const shown = interactive && hover ? hover : value
  const pct = (clampStars(shown) / 5) * 100
  const stars = (fill: boolean) => [0, 1, 2, 3, 4].map((i) => <Icon key={i} name="star" size={size} className={cn("block", fill && "fill-current")} />)

  if (!interactive) {
    return (
      <span className="inline-flex items-center gap-2" role="img" title={value ? t("ratingOutOf", { value }) : t("noRating")} aria-label={ariaLabel ?? t("ratingLabel", { value })}>
        <span aria-hidden className="relative inline-flex leading-[0] text-line-2">
          {stars(false)}
          <span className="absolute inset-0 inline-flex overflow-hidden whitespace-nowrap text-accent" style={{ width: pct + "%" }}>
            {stars(true)}
          </span>
        </span>
        {count != null && <span className="font-mono text-11/none font-semibold tracking-display text-txt-muted">{count}</span>}
      </span>
    )
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const next = starKeyValue(e.key, value)
    if (next == null) return
    e.preventDefault()
    onChange!(next)
  }
  return (
    <span
      className="focus-ring relative inline-flex cursor-pointer items-center gap-2 [&:hover_.ct-fill]:text-accent-bright"
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel ?? t("rating")}
      aria-valuemin={0}
      aria-valuemax={5}
      aria-valuenow={value}
      aria-valuetext={t("ratingOutOf", { value })}
      onKeyDown={onKeyDown}
      onMouseLeave={() => setHover(0)}
    >
      <span aria-hidden className="relative inline-flex leading-[0] text-line-2">
        {stars(false)}
        <span className="ct-fill absolute inset-0 inline-flex overflow-hidden whitespace-nowrap text-accent" style={{ width: pct + "%" }}>
          {stars(true)}
        </span>
        <span className="absolute inset-0 flex">
          {[1, 2, 3, 4, 5].map((n) => (
            <React.Fragment key={n}>
              <span aria-hidden className="m-0 h-full flex-1 cursor-pointer" onMouseEnter={() => setHover(n - 0.5)} onClick={() => onChange!(n - 0.5 === value ? 0 : n - 0.5)} />
              <span aria-hidden className="m-0 h-full flex-1 cursor-pointer" onMouseEnter={() => setHover(n)} onClick={() => onChange!(n === value ? 0 : n)} />
            </React.Fragment>
          ))}
        </span>
      </span>
    </span>
  )
}

export function CtStatusPill({ status, className }: { status: CtStatusKey; className?: string }) {
  const t = useTranslations("common.catalog")
  const s = CT_STATUS[status]
  if (!s) return null
  return (
    <Badge tone={s.tone} className={className}>
      <Icon name={s.icon} size={12} className={status === "wishlist" ? "fill-current" : undefined} />
      {t(`status.${status}.label`)}
    </Badge>
  )
}

export function CtStatusMenu({ gameId, trigger, align }: { gameId: string; trigger: React.ReactElement; align?: "start" | "end" }) {
  const t = useTranslations("common.catalog")
  const cur = useCtStatus(gameId)
  return (
    <Menu
      trigger={trigger}
      aria-label={t("log")}
      align={align}
      items={[
        ...CT_STATUS_ORDER.map((k) => ({
          label: t(`status.${k}.label`),
          icon: CT_STATUS[k].icon,
          tone: CT_STATUS[k].tone,
          checked: cur === k,
          onSelect: () => CtStore.setStatus(gameId, k),
        })),
        ...(cur ? [{ sep: true }, { label: t("removeFromLibrary"), icon: "x" as const, danger: true, onSelect: () => CtStore.setStatus(gameId, cur) }] : []),
      ]}
    />
  )
}

export function CtLogButton({ gameId, block = false, size = "md" }: { gameId: string; block?: boolean; size?: "sm" | "md" }) {
  const t = useTranslations("common.catalog")
  const cur = useCtStatus(gameId)
  const s = cur ? CT_STATUS[cur] : null
  return (
    <CtStatusMenu
      gameId={gameId}
      align={block ? "end" : "start"}
      trigger={
        <button
          type="button"
          className={cn(
            "inline-flex items-center gap-1.5 border border-solid cut-tag cut-tag-edge chamfer-8 transition-[border-color,background,color] duration-fast ease-std focus-edge",
            CAPTION_11,
            size === "sm" ? "h-control-sm px-2.5" : "h-control-md px-3",
            block && "w-full justify-center",
            s ? [TONE_STYLE[s.tone].tint, TONE_STYLE[s.tone].ink, "border-line-2 [--cut-line:var(--line-2)]"] : "border-line-2 [--cut-line:var(--line-2)] bg-panel-2 text-txt hover:border-accent-line hover:[--cut-line:var(--accent-line)]",
          )}
        >
          <Icon name={s ? s.icon : "plus"} size={size === "sm" ? 13 : 15} className={cur === "wishlist" ? "fill-current" : undefined} />
          {cur ? t(`status.${cur}.label`) : t("log")}
          <Icon name="chevronDown" size={13} className="opacity-60" />
        </button>
      }
    />
  )
}
