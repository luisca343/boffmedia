"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { ActionBtn, AuthorLine, Avatar, Icon, ReactionControl, RichText, toast } from "./ui"
import { CaptureCard } from "./cards/CaptureCard"
import { BattleCard } from "./cards/BattleCard"
import { MediaCard } from "./cards/MediaCard"
import { PlaceCard } from "./cards/PlaceCard"
import { PollCard } from "./cards/PollCard"
import { QuoteCard } from "./cards/QuoteCard"
import { PostMenu } from "./PostMenu"
import { useBookmark, useReact, useRetrino } from "../_hooks/queries"
import { usePane } from "../_hooks/usePane"
import { useRequireSignIn } from "../_hooks/useRequireSignIn"
import { useComposeStore } from "../_stores/composeStore"
import { useDisplayStore } from "../_stores/displayStore"
import { usePaneStore } from "../_stores/paneStore"
import type { RookerPost } from "../_types"

/**
 * One trino in a column.
 *
 * The whole card opens its thread in the reading pane, but the card itself is not
 * interactive: a real link (empty, named after the author, `href` the canonical
 * `/trino/<id>` route so open-in-new-tab works) is stretched over it with
 * `absolute inset-0`, and every other control — avatar, name, #tags, @mentions,
 * attachments, the action row, the menu — sits above it with `relative z-10`. Same
 * click target, plus Tab and Enter, and a focus ring that wraps the card.
 *
 * Density is read straight from the Pantalla store rather than passed down: it is a
 * display preference, not data. A trino whose thread is the open pane wears the
 * selected look (an accent edge and a faint wash).
 */
/**
 * The retrino control. Retrinar or Citar is a choice, so for a trino the reader has not
 * retrinoed the control opens a two-entry menu; once retrinoed it is a plain toggle that undoes
 * it (nothing to choose). The menu is `absolute` and anchored to the control, so opening it never
 * moves the action row. It opens upward in the card (`up`) because the cards below paint over a
 * downward panel; the thread pane, which has room below its action row, asks for `down`. At the top
 * of a scrolling column there is no room above, so an `up` menu measures the nearest scroller (as
 * PostMenu does for the bottom) and opens downward instead of being clipped.
 */
export function RetrinoAction({
  post,
  showCount = true,
  placement = "up",
}: {
  post: RookerPost
  showCount?: boolean
  placement?: "up" | "down"
}) {
  const t = useTranslations("rooker")
  const requireSignIn = useRequireSignIn()
  const retrino = useRetrino()
  const startQuote = useComposeStore((s) => s.startQuote)
  const openOverlay = usePaneStore((s) => s.openOverlay)
  const [open, setOpen] = useState(false)
  const [flipped, setFlipped] = useState(false)
  const wrap = useRef<HTMLSpanElement>(null)
  const first = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    first.current?.focus()
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      wrap.current?.querySelector("button")?.focus()
    }
    document.addEventListener("pointerdown", onDown)
    // Capture phase: Escape closes the menu before the shell's own Escape (close the pane).
    document.addEventListener("keydown", onKey, true)
    return () => {
      document.removeEventListener("pointerdown", onDown)
      document.removeEventListener("keydown", onKey, true)
    }
  }, [open])

  const choose = () => {
    if (!requireSignIn("retrino")) return
    if (post.me.retrino) {
      retrino.mutate(post.id)
      return
    }
    if (!open && wrap.current && placement === "up") {
      // Two entries and their padding: about 6rem. Look for the scroller that would clip it.
      let top = 0
      for (let el = wrap.current.parentElement; el; el = el.parentElement) {
        const overflowY = getComputedStyle(el).overflowY
        if (overflowY === "auto" || overflowY === "scroll") {
          top = el.getBoundingClientRect().top
          break
        }
      }
      setFlipped(wrap.current.getBoundingClientRect().top - 96 < top)
    }
    setOpen((v) => !v)
  }

  const entry =
    "flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.875rem] font-semibold text-rk-fg transition-colors hover:bg-rk-raised"

  return (
    <span ref={wrap} className={cn("relative inline-flex", open && "z-30")}>
      <ActionBtn
        icon="retrino"
        label={post.me.retrino ? t("post.actions.undoRetrino") : t("post.actions.retrino")}
        count={showCount ? post.counts.retrinos : undefined}
        variant="rt"
        active={post.me.retrino}
        fillActive={false}
        disabled={retrino.isPending}
        buttonProps={
          post.me.retrino ? undefined : { "aria-haspopup": "menu", "aria-expanded": open }
        }
        onClick={choose}
      />
      {open && (
        <div
          role="menu"
          aria-label={t("post.actions.retrino")}
          className={cn(
            "absolute left-0 z-20 min-w-[11rem] animate-[rk-fadeup_.14s_ease-out] rounded-[0.8125rem] border border-rk-line-strong bg-rk-elevated p-1.5",
            "shadow-[0_14px_36px_rgb(0_0_0/.42)] motion-reduce:animate-none",
            placement === "up" && !flipped ? "bottom-full mb-1" : "top-full mt-1",
          )}
        >
          <button
            ref={first}
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              retrino.mutate(post.id)
            }}
            className={entry}
          >
            <Icon name="retrino" size={18} />
            {t("post.actions.retrino")}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false)
              startQuote(post)
              openOverlay("compose")
            }}
            className={entry}
          >
            <Icon name="quote" size={18} />
            {t("post.actions.quote")}
          </button>
        </div>
      )}
    </span>
  )
}

export interface PostCardProps {
  post: RookerPost
  /** Suppresses the bottom rule on the last row of a flat list. */
  last?: boolean
}

export function PostCard({ post, last = false }: PostCardProps) {
  const router = useRouter()
  const t = useTranslations("rooker")
  const requireSignIn = useRequireSignIn()
  const { pane, open } = usePane()
  const react = useReact()
  const bookmark = useBookmark()
  const startReply = useComposeStore((s) => s.startReply)
  const openOverlay = usePaneStore((s) => s.openOverlay)

  const compact = useDisplayStore((s) => s.density) === "compacto"
  const selected = pane?.kind === "thread" && pane.id === post.id
  const avatar = compact ? 40 : 44
  const openThread = () => open({ kind: "thread", id: post.id })
  const openProfile = (handle: string) => open({ kind: "profile", handle })

  const attachment = post.capture ? (
    <CaptureCard data={post.capture} />
  ) : post.battle ? (
    <BattleCard data={post.battle} author={post.author} />
  ) : post.mediaUrl ? (
    <MediaCard url={post.mediaUrl} />
  ) : post.place ? (
    <PlaceCard place={post.place} />
  ) : post.poll ? (
    <PollCard postId={post.id} poll={post.poll} />
  ) : null

  const toggleBookmark = () => {
    if (!requireSignIn("save")) return
    const saving = !post.me.bookmark
    bookmark.mutate(post.id, {
      onSuccess: () => {
        if (saving) {
          toast(t("toast.saved"), "success", 4200, {
            action: { label: t("toast.viewSaved"), onAction: () => router.push("/smartrotom/rooker/guardados") },
          })
        }
      },
    })
  }

  const banner = "mb-1 flex items-center gap-1.5 text-[0.8125rem] font-semibold text-rk-fg-muted ml-[calc(var(--rk-av)+0.75rem)]"

  return (
    <article
      className={cn(
        "relative px-rk-x py-rk-y transition-colors hover:bg-rk-card/60",
        !last && "border-b border-rk-line",
        selected && "bg-rk-accent/[.07] shadow-[inset_3px_0_0_rgb(var(--rk-accent))] hover:bg-rk-accent/[.07]",
      )}
      style={{ ["--rk-av" as string]: `${avatar}px` }}
    >
      <Link
        href={`/smartrotom/rooker/trino/${post.id}`}
        onClick={(e) => {
          // A modified click keeps its browser meaning (new tab, new window).
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          openThread()
        }}
        aria-label={t("post.openAriaLabel", { name: post.author.displayName || post.author.username })}
        className="absolute inset-0 focus-visible:-outline-offset-[3px]"
      />

      {post.pinned && (
        <div className={cn(banner, "pointer-events-none relative text-rk-accent-ink")}>
          <Icon name="pin" size={14} fill />
          {t("post.pinnedBy")}
        </div>
      )}
      {post.retrinoBy && (
        <div className={cn(banner, "pointer-events-none relative")}>
          <Icon name="retrino" size={14} />
          {t("post.retrinoedBy", { handle: post.retrinoBy })}
        </div>
      )}

      <div className="grid grid-cols-[var(--rk-av)_minmax(0,1fr)] gap-x-3">
        <Avatar
          user={post.author}
          size={avatar}
          className="relative z-10 self-start"
          onClick={post.author.handle ? () => openProfile(post.author.handle as string) : undefined}
        />

        {/* Click-through: only the links and controls inside take the pointer, so
            everything else falls to the link stretched over the card. */}
        <div className="pointer-events-none min-w-0 [&_a]:pointer-events-auto [&_a]:relative [&_a]:z-10">
          <div className="flex items-center justify-between gap-2">
            <AuthorLine author={post.author} createdAt={post.createdAt} compact={compact} onOpenProfile={openProfile} />
            <PostMenu
              postId={post.id}
              authorUuid={post.author.uuid}
              authorName={post.author.displayName || post.author.username}
              institution={post.author.institution}
              pinned={post.pinned}
              isReply={post.parentId != null}
              className="pointer-events-auto relative z-10"
            />
          </div>

          {post.text && (
            <div className="mt-0.5">
              <RichText text={post.text} onMention={openProfile} />
            </div>
          )}

          {attachment && <div className="pointer-events-auto relative z-10 mt-2.5">{attachment}</div>}
          {post.quote && (
            <div className="pointer-events-auto relative z-10 mt-2.5">
              <QuoteCard quote={post.quote} />
            </div>
          )}

          <div className="pointer-events-auto relative z-10 -ml-2 mt-2 flex items-center gap-0.5">
            <ActionBtn
              icon="reply"
              label={t("post.actions.reply")}
              count={post.counts.replies}
              variant="accent"
              onClick={() => {
                if (!requireSignIn("reply")) return
                startReply({ id: post.id, handle: post.author.handle })
                openOverlay("compose")
              }}
            />
            <RetrinoAction post={post} />
            <ReactionControl
              reactions={post.counts.reactions}
              mine={post.me.reaction}
              onReact={(type) => requireSignIn("react") && react.mutate({ id: post.id, type })}
              disabled={react.isPending}
            />
            <span className="flex-1" />
            <ActionBtn
              icon="bookmark"
              label={post.me.bookmark ? t("post.actions.unsave") : t("post.actions.save")}
              variant="accent"
              active={post.me.bookmark}
              disabled={bookmark.isPending}
              onClick={toggleBookmark}
            />
          </div>
        </div>
      </div>
    </article>
  )
}
