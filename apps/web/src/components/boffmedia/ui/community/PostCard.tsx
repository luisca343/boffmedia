"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Badge, CAPTION, CARD_HIT, Chip, Icon, type IconName } from "@boffmedia/ui"
import { STATUS_BADGE } from "@/components/boffmedia/ui/events/status-map"
import { Byline } from "./CmAvatar"
import { timeAgo, type BlogCategoryLike, type BlogPostLike } from "./community-util"

// Reading-time chip shared by every card variant (mirrors .bl-read).
function BlRead({ mins }: { mins: number }) {
  const t = useTranslations("common.blog")
  return (
    <span className={cn(CAPTION, "inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-txt-dim")}>
      <Icon name="clock" size={13} className="text-txt-muted" />
      {t("readMinutes", { mins })}
    </span>
  )
}

// The piece that populates the Blog. One component, four skins:
//   feature (cover + image-slot), grid, row (horizontal list) and mini (sidebar).
// The accent rail + glyph are tinted with the post's category hue. Mirrors
// .bl-feature / .bl-card / .bl-row / .bl-mini from comunidad.css.
// Every skin is a non-interactive container whose first child is the CARD_HIT
// link (named by the title); the byline chip sits above it, so one Tab stop opens
// the post and a second reaches the author.
// [deferred] The <image-slot> drop-zone is not wired locally, so the media panel
// shows the tinted glyph until an image-upload flow exists.
export function PostCard({
  post,
  variant = "grid",
  onOpen,
}: {
  post: BlogPostLike
  variant?: "grid" | "feature" | "row" | "mini"
  onOpen?: (href: string) => void
}) {
  const t = useTranslations("common.blog")
  const titleId = React.useId()
  const href = "/blog/" + post.slug
  const label = post.categoryLabel || "Blog"
  const style = { "--phue": post.hue } as React.CSSProperties
  const glyph = "text-[hsl(var(--phue)_74%_62%)] opacity-90"
  const above = "relative z-local-2"
  const hit = (
    <Link
      href={href}
      className={CARD_HIT}
      aria-labelledby={titleId}
      onClick={(e) => {
        if (onOpen) {
          e.preventDefault()
          onOpen(href)
        }
      }}
    />
  )

  if (variant === "feature") {
    return (
      <div
        style={style}
        className="relative isolate grid grid-cols-[1.05fr_1fr] items-stretch border border-solid border-line border-l-4 border-l-[hsl(var(--phue)_72%_55%)] bg-panel transition-[border-color,background] duration-fast cut-corner cut-corner-edge corner-16 hover:[--cut-line:var(--accent-line)] hover:bg-panel-2 hover:border-accent-line hover:border-l-accent"
      >
        {hit}
        <div className="relative min-h-[20rem] overflow-hidden bg-panel-2">
          <div aria-hidden className="absolute inset-0 z-local-0 [background:radial-gradient(120%_90%_at_20%_10%,color-mix(in_srgb,hsl(var(--phue)_72%_45%)_30%,transparent),transparent_60%)]" />
          <Icon name={post.icon} size={168} className={cn("pointer-events-none absolute -bottom-[0.875rem] -right-[0.875rem]", glyph)} />
          <div aria-hidden className="pointer-events-none absolute inset-0 z-local-0 scanlines-soft" />
          <div aria-hidden className="pointer-events-none absolute inset-0 z-local-0 opacity-20 [background-image:radial-gradient(var(--line-2)_1px,transparent_1px)] [background-size:22px_22px]" />
        </div>
        <div className="flex flex-col gap-[0.875rem] px-8 py-[1.875rem]">
          <div className="flex items-center gap-2.5">
            <Badge tone="accent">{label}</Badge>
            <Badge {...STATUS_BADGE.tag}>{t("featured")}</Badge>
          </div>
          <h2 id={titleId} className="text-[clamp(1.75rem,3vw,2.5rem)]">{post.title}</h2>
          <p className="text-pretty text-16/[1.6] text-txt-muted">{post.excerpt}</p>
          <div className="mt-auto flex items-center justify-between gap-3 pt-2">
            <Byline author={post.author} when={post.publishedAt} onOpen={onOpen} className={above} />
            <BlRead mins={post.readMins} />
          </div>
        </div>
      </div>
    )
  }

  if (variant === "row") {
    return (
      <div
        style={style}
        className="relative isolate grid min-w-0 grid-cols-[7.25rem_1fr] items-stretch border border-solid border-line border-l-4 border-l-[hsl(var(--phue)_72%_55%)] bg-panel transition-[border-color,background] duration-fast cut-corner cut-corner-edge corner-16 hover:border-accent-line hover:[--cut-line:var(--accent-line)] hover:border-l-accent hover:bg-panel-2"
      >
        {hit}
        <div className="relative grid place-items-center overflow-hidden bg-panel-2">
          <div aria-hidden className="absolute inset-0 [background:radial-gradient(120%_120%_at_50%_0%,color-mix(in_srgb,hsl(var(--phue)_72%_45%)_26%,transparent),transparent_65%)]" />
          <Icon name={post.icon} size={44} className={cn("relative", glyph)} />
        </div>
        <div className="flex min-w-0 flex-col gap-[0.4375rem] px-[1.125rem] py-[0.9375rem]">
          <span>
            <Badge tone="accent">{label}</Badge>
          </span>
          <h3 id={titleId} className="font-display text-18/[1.15] font-bold uppercase not-italic">{post.title}</h3>
          <p className="line-clamp-2 text-14/[1.5] text-txt-muted">{post.excerpt}</p>
          <div className="mt-[3px] flex items-center justify-between gap-2.5">
            <Byline author={post.author} when={post.publishedAt} onOpen={onOpen} size={26} className={above} />
            <BlRead mins={post.readMins} />
          </div>
        </div>
      </div>
    )
  }

  if (variant === "mini") {
    return (
      <div style={style} className="group relative isolate flex items-center gap-3 border-b border-solid border-line px-1 py-2.5 last:border-b-0">
        {hit}
        <span className="grid h-10 w-10 flex-none place-items-center border border-solid border-line-2 bg-[color-mix(in_srgb,hsl(var(--phue)_70%_50%)_12%,var(--panel-2))] text-[hsl(var(--phue)_74%_62%)] cut-seal cut-seal-edge seal-8 [--cut-line:var(--line-2)]">
          <Icon name={post.icon} size={19} />
        </span>
        <div>
          <p id={titleId} className="line-clamp-2 font-body text-14/[1.25] font-semibold text-txt group-hover:text-accent-bright">{post.title}</p>
          <div className={cn(CAPTION, "mt-[0.3125rem] font-medium text-txt-dim")}>
            {label} · <TimeAgoText when={post.publishedAt} />
          </div>
        </div>
      </div>
    )
  }

  // grid (default)
  return (
    <div
      style={style}
      className="relative isolate flex min-w-0 flex-col border border-solid border-line border-t-4 border-t-[hsl(var(--phue)_72%_55%)] bg-panel transition-[border-color,background] duration-fast cut-corner cut-corner-edge corner-16 hover:[--cut-line:var(--accent-line)] hover:bg-panel-2 hover:border-accent-line hover:border-t-accent"
    >
      {hit}
      <div className="relative grid h-[8.25rem] place-items-center overflow-hidden bg-panel-2">
        <div aria-hidden className="absolute inset-0 [background:radial-gradient(120%_100%_at_80%_0%,color-mix(in_srgb,hsl(var(--phue)_72%_45%)_24%,transparent),transparent_62%)]" />
        <Icon name={post.icon} size={54} className={cn("relative", glyph)} />
        <span className="pointer-events-none absolute left-2.5 top-2.5 z-local-2">
          <Badge tone="accent">{label}</Badge>
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2 px-[1.125rem] pb-2 pt-4">
        <h3 id={titleId} className="font-display text-20/[1.12] font-bold uppercase not-italic tracking-text">{post.title}</h3>
        <p className="line-clamp-3 text-14/[1.55] text-txt-muted">{post.excerpt}</p>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2.5 border-t border-solid border-line px-[1.125rem] pb-4 pt-3">
        <Byline author={post.author} when={post.publishedAt} onOpen={onOpen} size={26} className={above} />
        <BlRead mins={post.readMins} />
      </div>
    </div>
  )
}

// tiny helper so the mini meta can show a relative time without a full Byline
function TimeAgoText({ when }: { when: string }) {
  return <>{timeAgo(when)}</>
}

// The category filter chip used by the Blog toolbar (mirrors .bl-catchip).
// The category hue tints the glyph; the selected state is the shared Chip's.
export function BlogCatChip({
  cat,
  selected,
  onClick,
}: {
  cat: BlogCategoryLike | { label: string; icon: IconName; hue: number }
  selected?: boolean
  onClick?: () => void
}) {
  return (
    <Chip selected={selected} onClick={onClick}>
      <span style={{ "--phue": cat.hue } as React.CSSProperties} className="inline-flex text-[hsl(var(--phue)_72%_62%)]">
        <Icon name={cat.icon} size={14} />
      </span>
      {cat.label}
    </Chip>
  )
}
