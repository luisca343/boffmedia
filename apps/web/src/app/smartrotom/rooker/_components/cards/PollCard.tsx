"use client"

import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon } from "../ui"
import { useVote } from "../../_hooks/queries"
import { useRequireSignIn } from "../../_hooks/useRequireSignIn"
import { percentages, timeLeft } from "../../_utils/poll"
import type { RookerPoll } from "../../_types"

/**
 * An encuesta, attached to a trino.
 *
 * The layout is the same in every state, so nothing moves under a thumb that is aiming at an
 * option: each option is one fixed-height row whose right-hand slot always exists (empty
 * before results, the percentage after), and the line under the rows is always one line (a
 * hint before results, the total after, plus the time left). Voting only fills the rows in.
 *
 * Results stay hidden until the reader voted, the poll closed, or the reader wrote it: seeing
 * them first would steer the vote. A vote is final, so once cast (or once closed) the rows stop
 * being buttons. `preview` draws the poll as the composer will publish it: plain rows, no
 * controls, because nothing can be voted on a draft.
 */
export function PollCard({
  postId,
  poll,
  preview = false,
}: {
  postId?: number
  poll: Pick<RookerPoll, "options"> & Partial<Omit<RookerPoll, "options">>
  preview?: boolean
}) {
  const t = useTranslations("rooker")
  const requireSignIn = useRequireSignIn()
  const vote = useVote()

  const counts = poll.counts ?? null
  const showResults = !preview && counts !== null
  const pct = counts ? percentages(counts) : []
  const closed = poll.closed ?? false
  const myVote = poll.myVote ?? null
  const canVote = !preview && !closed && myVote === null && postId !== undefined
  const left = poll.expiresAt ? timeLeft(poll.expiresAt) : null

  const cast = (option: number) => {
    if (!canVote || postId === undefined || vote.isPending || !requireSignIn("vote")) return
    vote.mutate({ id: postId, option })
  }

  let status: string
  if (preview) status = t("poll.card.preview")
  else if (showResults) status = t("poll.card.votes", { count: poll.total ?? 0 })
  else status = t("poll.card.voteToSee")

  const timing = closed
    ? t("poll.card.closed")
    : left
      ? t(`poll.card.timeLeft.${left.unit}`, { count: left.count })
      : null

  return (
    <div className="rounded-rk-card border border-rk-line bg-rk-card p-3">
      <ul className="flex flex-col gap-1.5">
        {poll.options.map((label, i) => {
          const mine = myVote === i
          const row = (
            <>
              {showResults && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-[inherit]",
                    mine ? "bg-rk-accent/25" : "bg-rk-elevated",
                  )}
                  style={{ width: `${pct[i] ?? 0}%` }}
                />
              )}
              <span className="relative flex min-w-0 flex-1 items-center gap-1.5">
                {mine && <Icon name="check" size={16} className="flex-none text-rk-accent-ink" />}
                <span
                  className={cn(
                    "truncate text-[0.9375rem]",
                    mine ? "font-bold text-rk-fg" : "text-rk-fg",
                  )}
                >
                  {label}
                </span>
              </span>
              {/* The slot is always there so the label never moves when results appear. */}
              <span className="relative w-11 flex-none text-right text-[0.875rem] font-bold tabular-nums text-rk-fg">
                {showResults ? `${pct[i] ?? 0}%` : ""}
              </span>
            </>
          )
          const base =
            "relative flex h-10 w-full items-center gap-2 overflow-hidden rounded-rk border px-3 text-left"
          return (
            <li key={i}>
              {canVote ? (
                <button
                  type="button"
                  onClick={() => cast(i)}
                  disabled={vote.isPending}
                  className={cn(
                    base,
                    "border-rk-line-strong transition-colors hover:border-rk-accent hover:bg-rk-accent/10",
                    vote.isPending && "pointer-events-none opacity-60",
                  )}
                >
                  {row}
                </button>
              ) : (
                <div className={cn(base, mine ? "border-rk-accent" : "border-rk-line")}>{row}</div>
              )}
            </li>
          )
        })}
      </ul>
      <p className="mt-2 flex h-5 items-center gap-1.5 text-[0.8125rem] text-rk-fg-muted">
        <span className="min-w-0 truncate">{status}</span>
        {timing && (
          <>
            <span aria-hidden="true">·</span>
            <span className="flex-none">{timing}</span>
          </>
        )}
      </p>
    </div>
  )
}
