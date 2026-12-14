"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Avatar, Icon, type IconName } from "../ui"
import { useFormat } from "../../_hooks/useFormat"
import { usePane } from "../../_hooks/usePane"
import type { RookerPost, RookerQuote } from "../../_types"

/** What the quoted trino carries besides its words, as a one-line chip (the quote never embeds a second card). */
function carries(
  post: RookerPost,
): { icon: IconName; key: "capture" | "battle" | "media" | "place" | "poll" } | null {
  if (post.capture) return { icon: "star", key: "capture" }
  if (post.battle) return { icon: "swords", key: "battle" }
  if (post.mediaUrl) return { icon: "image", key: "media" }
  if (post.place) return { icon: "location", key: "place" }
  if (post.poll) return { icon: "poll", key: "poll" }
  return null
}

/**
 * The trino a trino quotes (Citar), embedded one level deep: author, when, the words and a
 * chip for what it carries. It opens the quoted thread in the reading pane. When the quoted
 * trino is deleted, hidden or gone for this reader the card says so instead of vanishing, so
 * a reply written against it still reads as a quote.
 *
 * `preview` (the composer's draft) draws the same box without the open action: nothing is
 * published yet, so there is nothing to open.
 */
export function QuoteCard({ quote, preview = false }: { quote: RookerQuote; preview?: boolean }) {
  const t = useTranslations("rooker")
  const { relTime } = useFormat()
  const { open } = usePane()
  const post = quote.post

  if (quote.missing || !post) {
    return (
      <div className="flex h-12 items-center gap-2 rounded-rk-card border border-dashed border-rk-line-strong bg-rk-card/60 px-3 text-[0.875rem] text-rk-fg-muted">
        <Icon name="quote" size={16} className="flex-none" />
        <span className="truncate">{t("quote.missing")}</span>
      </div>
    )
  }

  const name = post.author.displayName || post.author.username
  const chip = carries(post)
  const body = (
    <>
      <span className="flex min-w-0 items-center gap-2">
        <Avatar user={post.author} size={22} ring={false} />
        <b className="truncate text-[0.875rem] text-rk-fg">{name}</b>
        {post.author.handle && (
          <span className="truncate text-[0.8125rem] text-rk-fg-muted">@{post.author.handle}</span>
        )}
        <span className="flex-none text-[0.8125rem] text-rk-fg-muted">
          · {relTime(post.createdAt)}
        </span>
      </span>
      {post.text && (
        <span className="mt-1 line-clamp-4 block whitespace-pre-wrap text-[0.9375rem] leading-snug text-rk-fg">
          {post.text}
        </span>
      )}
      {chip && (
        <span className="mt-1.5 inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-rk-fg-muted">
          <Icon name={chip.icon} size={14} />
          {t(`quote.carries.${chip.key}`)}
        </span>
      )}
    </>
  )
  const box = "block w-full rounded-rk-card border border-rk-line bg-rk-card px-3 py-2.5 text-left"

  if (preview) return <div className={box}>{body}</div>
  return (
    <button
      type="button"
      onClick={() => open({ kind: "thread", id: post.id })}
      aria-label={t("quote.openAriaLabel", { name })}
      className={cn(box, "transition-colors hover:border-rk-line-strong hover:bg-rk-elevated")}
    >
      {body}
    </button>
  )
}
