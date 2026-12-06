"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Avatar, CAPTION } from "@boffmedia/ui"
import { ArtImage } from "@/components/boffmedia/ui/tools/ArtImage"
import { PlayerChip } from "./PlayerChip"
import { authorHue, timeAgo, type CmAuthor, type CmTone } from "./community-util"

// The shared authorship atoms of Blog + Foro: the tinted broadcast initial
// (CmAvatar), the byline (avatar + linked name + meta) and the #tag pills.
// Mirrors cm-ava / cm-byline / cm-tags from comunidad.css.

export function CmAvatar({
  author,
  hue,
  letter,
  size,
}: {
  author?: { avatar?: string; avatarUrl?: string | null; tone?: CmTone; name?: string } | null
  hue?: number
  letter?: string
  /** Pixel size asked by an older call site; snapped to Avatar sm 24 / md 36 / lg 64. */
  size?: number
}) {
  const h = hue != null ? hue : authorHue(author)
  const ch = letter || (author ? author.avatar : "?")
  const px = size ?? 36
  const step = px <= 28 ? "sm" : px <= 44 ? "md" : "lg"
  return (
    <Avatar size={step} hue={h} src={null} alt="" className="relative font-extrabold italic">
      {author?.avatarUrl ? (
        <ArtImage src={author.avatarUrl} alt={author.name ?? ""} sizes={`${px}px`} className="h-full w-full" fallback={<span>{ch}</span>} />
      ) : (
        ch
      )}
    </Avatar>
  )
}

export function Byline({
  author,
  when,
  sub,
  onOpen,
  link = true,
  size,
  now,
  className,
}: {
  author?: CmAuthor | null
  when?: string
  sub?: string
  onOpen?: (href: string) => void
  link?: boolean
  size?: number
  // Reference «now» for the relative timestamp. Undefined keeps the frozen
  // showcase CM_NOW default (see timeAgo); real pages pass a live Date.
  now?: Date
  /** Goes to the chip; cards pass `relative z-local-2` so it sits above their overlay. */
  className?: string
}) {
  if (!author) return null
  return (
    <PlayerChip
      name={author.name}
      handle={link ? author.handle : null}
      avatarUrl={author.avatarUrl}
      hue={authorHue(author)}
      size={size != null && size <= 30 ? "sm" : "md"}
      sub={sub || (when ? timeAgo(when, now) : author.role)}
      onOpen={onOpen}
      className={className}
    />
  )
}

export function CmTags({
  tags,
  onOpen,
  base = "/blog?tag=",
  max,
}: {
  tags?: string[]
  onOpen?: (href: string) => void
  base?: string
  max?: number
}) {
  if (!tags || !tags.length) return null
  const shown = max ? tags.slice(0, max) : tags
  return (
    <span className="relative z-local-2 inline-flex flex-wrap gap-1.5">
      {shown.map((t) => (
        <a
          key={t}
          href={"#" + base + t}
          onClick={(e) => {
            e.preventDefault()
            onOpen && onOpen(base + t)
          }}
          className={cn(
            "inline-flex min-h-6 items-center border border-solid border-line-2 bg-panel px-2 py-[0.3125rem] text-txt-muted no-underline transition-[color,border-color] duration-fast cut-tag cut-tag-edge chamfer-4 [--cut-line:var(--line-2)] focus-edge",
            CAPTION,
            "hover:border-accent-line hover:text-accent-bright",
          )}
        >
          <span className="text-txt-dim">#</span>
          {t}
        </a>
      ))}
    </span>
  )
}
