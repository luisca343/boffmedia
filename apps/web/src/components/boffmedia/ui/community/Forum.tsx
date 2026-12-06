"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Avatar, Badge, CAPTION, CAPTION_11, CARD_HIT, Icon, Panel, StatChip } from "@boffmedia/ui"
import { ArtImage } from "@/components/boffmedia/ui/tools/ArtImage"
import Link from "next/link"
import { Byline } from "./CmAvatar"
import { PlayerChip } from "./PlayerChip"
import { useRoleLabel } from "./roleLabel"
import { authorHue, fmtNum, timeAgo, type ForumCategoryLike, type ForumMember, type ForumStatsData, type ForumThreadLike } from "./community-util"

// The forum pieces: thread row, category tile, member row and the two sidebar
// widgets (online list + stats). Prefix fo- in comunidad.css.

export function ThreadRow({
  thread,
  onOpen,
  compact,
  showCat,
  now,
}: {
  thread: ForumThreadLike
  onOpen?: (href: string) => void
  compact?: boolean
  showCat?: boolean
  // Reference «now» for relative timestamps. Undefined keeps the frozen
  // showcase CM_NOW default; real pages pass a live Date.
  now?: Date
}) {
  const t = useTranslations("common.forum")
  const titleId = React.useId()
  const href = "/foro/" + thread.catSlug + "/" + thread.id
  const hot = thread.replies >= 3 || (thread.votes || 0) >= 40
  return (
    <div
      style={{ "--chue": thread.catHue ?? 28 } as React.CSSProperties}
      className={cn(
        "group relative isolate grid grid-cols-[auto_1fr_auto] items-center gap-4 border-b border-solid border-line px-5 py-[0.9375rem] transition-[background] duration-fast last:border-b-0 hover:bg-panel-2",
        compact && "px-[1.125rem] py-3",
      )}
    >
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
      <Avatar size="md" hue={thread.catHue ?? 28} src={null} alt="" className="relative font-extrabold italic">
        {thread.author?.avatarUrl ? (
          <ArtImage
            src={thread.author.avatarUrl}
            alt={thread.author.name ?? ""}
            sizes="36px"
            className="h-full w-full"
            fallback={<span>{thread.author.avatar}</span>}
          />
        ) : thread.author ? (
          thread.author.avatar
        ) : (
          "?"
        )}
      </Avatar>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-[0.5625rem]">
          {thread.pinned && <Icon name="bookmark" size={13} className="text-accent" />}
          {thread.locked && <Icon name="lock" size={13} className="text-txt-dim" />}
          <h3 id={titleId} className="font-display text-18/[1.2] font-bold uppercase not-italic tracking-text group-hover:text-accent-bright">{thread.title}</h3>
          {thread.solved && <Badge tone="ok">{t("solved")}</Badge>}
        </div>
        <div className={cn(CAPTION, "mt-1.5 flex flex-wrap items-center gap-3 text-txt-muted")}>
          <span>{thread.author ? thread.author.name : t("anonymous")}</span>
          {showCat && thread.catName && (
            <>
              <span className="text-line-2">·</span>
              <span>{thread.catName}</span>
            </>
          )}
          <span className="text-line-2">·</span>
          <span>{timeAgo(thread.createdAt, now)}</span>
          {thread.replies > 0 && thread.lastAuthor && (
            <>
              <span className="text-line-2">·</span>
              <span>
                {t("lastBy", { name: thread.lastAuthor.name })}
                {thread.lastAt && <> · {timeAgo(thread.lastAt, now)}</>}
              </span>
            </>
          )}
        </div>
      </div>
      <div className={cn("flex flex-none items-center gap-[1.125rem]", compact && "gap-3")}>
        <span className="text-center">
          <b className={cn("block font-mono text-16/none font-bold", hot ? "text-accent" : "text-txt")}>{thread.replies}</b>
          <span className={cn(CAPTION, "mt-1 block text-txt-dim")}>{t("replies")}</span>
        </span>
        <span className="text-center">
          <b className="block font-mono text-16/none font-bold text-txt">{fmtNum(thread.views)}</b>
          <span className={cn(CAPTION, "mt-1 block text-txt-dim")}>{t("views")}</span>
        </span>
      </div>
    </div>
  )
}

export function CategoryTile({ cat, onOpen, now }: { cat: ForumCategoryLike; onOpen?: (href: string) => void; now?: Date }) {
  const t = useTranslations("common.forum")
  const titleId = React.useId()
  const href = "/foro/" + cat.slug
  return (
    <div
      style={{ "--chue": cat.hue } as React.CSSProperties}
      className="relative isolate grid grid-cols-[3.5rem_1fr_auto] items-center gap-[1.125rem] border border-solid border-line border-l-4 border-l-[hsl(var(--chue)_72%_55%)] bg-panel px-[1.375rem] py-[1.125rem] max-[519px]:grid-cols-[2.75rem_1fr] max-[519px]:gap-x-3.5 max-[519px]:gap-y-3 max-[519px]:px-4 transition-[border-color,background] duration-fast cut-corner cut-corner-edge corner-16 hover:[--cut-line:var(--accent-line)] hover:border-accent-line hover:border-l-accent hover:bg-panel-2"
    >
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
      <span className="grid h-14 w-14 flex-none place-items-center self-start max-[519px]:h-11 max-[519px]:w-11 min-[520px]:self-center border border-solid border-[color-mix(in_srgb,hsl(var(--chue)_70%_50%)_42%,var(--line-2))] bg-[color-mix(in_srgb,hsl(var(--chue)_70%_50%)_14%,var(--panel-2))] text-[hsl(var(--chue)_78%_64%)] cut-seal cut-seal-edge seal-8 [--cut-line:color-mix(in_srgb,hsl(var(--chue)_70%_50%)_42%,var(--line-2))]">
        <Icon name={cat.icon} size={24} />
      </span>
      <div>
        <h3 id={titleId} className="flex items-center gap-2.5 font-display text-20/none font-bold uppercase not-italic">
          {cat.name}
          {cat.locked && <Icon name="lock" size={14} className="text-txt-dim" />}
        </h3>
        <p className="mt-[0.4375rem] text-14/[1.5] text-txt-muted">{cat.description}</p>
      </div>
      {/* On phones the counts sit under the description: beside it they pushed the row off-screen at 320. */}
      <div className="flex flex-none items-center gap-[1.375rem] max-[519px]:col-start-2 max-[519px]:flex-wrap max-[519px]:gap-y-3">
        <span className="text-center">
          <b className="block font-display text-24/none font-extrabold italic text-txt">{cat.threads}</b>
          <span className={cn(CAPTION, "mt-[0.3125rem] block text-txt-muted")}>{t("threads")}</span>
        </span>
        <span className="text-center">
          <b className="block font-display text-24/none font-extrabold italic text-txt">{fmtNum(cat.posts)}</b>
          <span className={cn(CAPTION, "mt-[0.3125rem] block text-txt-muted")}>{t("posts")}</span>
        </span>
        {cat.lastAuthor && cat.lastAt && (
          <div className="min-w-[9.375rem] border-l border-solid border-line pl-[1.375rem]">
            <span className={cn(CAPTION, "mb-2 block text-txt-dim")}>{t("lastActivity")}</span>
            <Byline author={cat.lastAuthor} when={cat.lastAt} size={24} link={false} now={now} />
          </div>
        )}
      </div>
    </div>
  )
}

const STATUS_DOT: Record<string, string> = { online: "bg-ok", idle: "bg-warn", offline: "bg-line-dim" }

export function CmMemberRow({
  member,
  rank,
  count,
  onOpen,
}: {
  member: ForumMember
  rank?: number
  count?: number
  onOpen?: (href: string) => void
  // Accepted for API parity with the other forum rows (OnlineList forwards it);
  // this row renders no relative timestamp so it is currently unused.
  now?: Date
}) {
  const roleLabel = useRoleLabel()
  // The row is not one big link: only the player chip (name + avatar) opens the profile.
  return (
    <div className="flex items-center gap-3 border-b border-solid border-line px-1 py-[0.5625rem] last:border-b-0">
      {rank != null && <span className="w-[1.375rem] flex-none font-display text-16/none font-extrabold italic text-accent">{rank}</span>}
      <PlayerChip
        name={member.name}
        handle={member.handle}
        avatarUrl={member.avatarUrl}
        hue={authorHue(member)}
        size="md"
        sub={roleLabel(member.role)}
        onOpen={onOpen}
        className="flex-1"
        badge={
          member.status ? (
            <span aria-hidden className={cn("h-2.5 w-2.5 rounded-full border-2 border-panel", STATUS_DOT[member.status] || "bg-line-dim")} />
          ) : undefined
        }
      />
      {count != null && <span className="flex-none font-mono text-13/none font-semibold text-accent">{count}</span>}
    </div>
  )
}

export function OnlineList({ members, onOpen, now }: { members: ForumMember[]; onOpen?: (href: string) => void; now?: Date }) {
  const t = useTranslations("common.forum")
  return (
    <Panel
      title={t("onlineNow")}
      media={<Icon name="users" size={16} className="text-accent" />}
      aside={<span className={cn(CAPTION_11, "text-ok")}>{members.length}</span>}
    >
      <div className="grid">
        {members.map((m) => (
          <CmMemberRow key={m.handle} member={m} onOpen={onOpen} now={now} />
        ))}
      </div>
    </Panel>
  )
}

export function ForumStats({ stats }: { stats: ForumStatsData }) {
  const t = useTranslations("common.forum")
  const cells: [string, string][] = [
    [fmtNum(stats.posts), t("posts")],
    [String(stats.threads), t("threads")],
    [fmtNum(stats.members), t("members")],
    [String(stats.online), t("online")],
  ]
  return (
    <Panel title={t("stats")} media={<Icon name="chart" size={16} className="text-accent" />}>
      <div className="grid grid-cols-2 gap-2">
        {cells.map(([val, label]) => (
          <StatChip key={label} size="md" tone="accent" value={val} label={label} />
        ))}
      </div>
      <p className={cn(CAPTION_11, "mt-[0.875rem] text-center leading-[1.4] text-txt-muted")}>
        {t("newMember")} <b className="text-accent">{stats.newest}</b>
      </p>
    </Panel>
  )
}
