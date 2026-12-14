"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import { FollowRow } from "./FollowRow"
import { Avatar, ReactionSummary, Skeleton, Verified } from "./ui"
import { useOfficialNotice, useSuggestions, useToday, useTrends } from "../_hooks/queries"
import { useFormat } from "../_hooks/useFormat"
import { usePane } from "../_hooks/usePane"

function Block({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-rk-line px-rk-x py-4">
      <h3 className="mb-3 flex items-center justify-between gap-2 font-rk-display text-[0.8125rem] font-extrabold uppercase leading-none tracking-[.07em] text-rk-fg-muted">
        {title}
        {aside && <span className="text-[0.78125rem] font-medium normal-case tracking-normal">{aside}</span>}
      </h3>
      {children}
    </section>
  )
}

/**
 * «Aviso oficial»: the pinned trino of an institution, when there is one. It reads the same
 * data the nido's first row does, so there is nothing to curate; with no official pin the
 * block is simply not there.
 */
function OfficialNotice() {
  const t = useTranslations("rooker")
  const { relTime } = useFormat()
  const { open } = usePane()
  const { data: notice } = useOfficialNotice()
  if (!notice) return null
  const { author } = notice
  const name = author.displayName || author.username
  return (
    <Block title={t("idle.officialNotice")}>
      <button
        type="button"
        onClick={() => open({ kind: "thread", id: notice.id })}
        className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-rk px-2 py-2 text-left transition-colors hover:bg-rk-elevated"
      >
        <Avatar user={author} size={40} ring={false} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5 text-[0.9375rem]">
            <b className="truncate text-rk-fg">{name}</b>
            {author.isVerified && <Verified size={14} />}
            <span className="flex-none text-rk-fg-muted">· {relTime(notice.createdAt)}</span>
          </span>
          {notice.text && (
            <span className="mt-0.5 line-clamp-4 block whitespace-pre-wrap text-[0.9375rem] leading-snug text-rk-fg">
              {notice.text}
            </span>
          )}
        </span>
      </button>
    </Block>
  )
}

/**
 * «Lo más sonado hoy»: the trino that gathered the most reactions in the last 24 hours.
 * It is the same card the notice uses, with the reactions' facepile under the text. With no
 * reactions today there is no trino and the block is absent.
 */
function HotToday() {
  const t = useTranslations("rooker")
  const { relTime } = useFormat()
  const { open } = usePane()
  const { data } = useToday()
  const post = data?.top
  if (!post) return null
  const { author } = post
  const name = author.displayName || author.username
  return (
    <Block title={t("idle.hot")}>
      <button
        type="button"
        onClick={() => open({ kind: "thread", id: post.id })}
        className="-mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-rk px-2 py-2 text-left transition-colors hover:bg-rk-elevated"
      >
        <Avatar user={author} size={40} ring={false} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5 text-[0.9375rem]">
            <b className="truncate text-rk-fg">{name}</b>
            {author.isVerified && <Verified size={14} />}
            <span className="flex-none text-rk-fg-muted">· {relTime(post.createdAt)}</span>
          </span>
          {post.text && (
            <span className="mt-0.5 line-clamp-3 block whitespace-pre-wrap text-[0.9375rem] leading-snug text-rk-fg">
              {post.text}
            </span>
          )}
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <ReactionSummary reactions={post.counts.reactions} />
            <span className="text-[0.8125rem] font-semibold text-rk-fg-subtle">
              {t("idle.hotReplies", { count: post.counts.replies })}
            </span>
          </span>
        </span>
      </button>
    </Block>
  )
}

/**
 * «Jugando ahora»: connected players, the ones the reader follows first. The server already
 * left out the reader and the official accounts; the follow state is the real one, and a
 * Seguir press refreshes it through useFollow like everywhere else. Nobody connected, no block.
 */
function PlayingNow() {
  const t = useTranslations("rooker")
  const { data } = useToday()
  const playing = data?.playing
  if (!playing?.length) return null
  return (
    <section className="border-b border-rk-line py-4">
      <h3 className="mb-1 flex items-center justify-between gap-2 px-rk-x font-rk-display text-[0.8125rem] font-extrabold uppercase leading-none tracking-[.07em] text-rk-fg-muted">
        {t("idle.playing")}
        <span className="text-[0.78125rem] font-medium normal-case tracking-normal">
          {t("idle.playingCount", { count: playing.length })}
        </span>
      </h3>
      {playing.map((p) => (
        <FollowRow key={p.profile.uuid} user={p.profile} isFollowing={p.isFollowing} status={p.status} />
      ))}
    </section>
  )
}

/**
 * What the pane shows when nothing is open: the official notice (when there is one), the top
 * trino of the day, Tendencias, who is playing now and A quién seguir, all derived
 * from what players actually did (a GROUP BY over the last seven days' hashtags, and the
 * most-followed trainers the reader does not follow yet). Nothing here is curated, so
 * each block has a real empty state instead of filler.
 *
 * The bar next to a tag is its share of the busiest tag's trinos.
 */
export function IdlePane() {
  const t = useTranslations("rooker")
  const { fmt } = useFormat()
  const { data: trends, isLoading: trendsLoading } = useTrends(5)
  const { data: suggestions, isLoading: suggestionsLoading } = useSuggestions(5)
  const { isPending: noticePending } = useOfficialNotice()
  const { isPending: todayPending } = useToday()
  const top = Math.max(1, ...(trends ?? []).map((x) => x.posts))
  // The pane paints once, when all four reads are in: the optional blocks (Aviso oficial, Lo más
  // sonado hoy, Jugando ahora) sit above or between Tendencias and A quién seguir, so a block
  // landing later would push rows the reader is already aiming at. Until then, skeletons.
  const settling = trendsLoading || suggestionsLoading || noticePending || todayPending

  return (
    <div>
      {!settling && <OfficialNotice />}
      {!settling && <HotToday />}
      <Block title={t("idle.trends")} aside={t("idle.last7")}>
        {settling ? (
          <div className="space-y-3">
            <Skeleton className="h-3.5 w-32" />
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-3.5 w-28" />
          </div>
        ) : trends?.length ? (
          <ol>
            {trends.map((trend, i) => (
              <li key={trend.tag}>
                <Link
                  href={`/smartrotom/rooker/buscar?q=${encodeURIComponent(`#${trend.tag}`)}`}
                  className="-mx-2 grid grid-cols-[1.625rem_minmax(0,1fr)_auto] items-center gap-2.5 rounded-rk px-2 py-1.5 transition-colors hover:bg-rk-elevated"
                >
                  <span className="text-center font-rk-display text-[1.0625rem] font-extrabold leading-none text-rk-fg-subtle">
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <b className="block truncate font-bold text-rk-fg">#{trend.tag}</b>
                    <span className="block text-[0.8125rem] text-rk-fg-muted">
                      {t("common.postsCount", { formatted: fmt(trend.posts), count: trend.posts })}
                    </span>
                  </span>
                  <span className="h-1.5 w-16 overflow-hidden rounded-[3px] bg-rk-elevated" aria-hidden>
                    <i className="block h-full rounded-[3px] bg-rk-accent" style={{ width: `${Math.max(8, (trend.posts / top) * 100)}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-[0.875rem] leading-relaxed text-rk-fg-muted">{t("idle.trendsEmpty")}</p>
        )}
      </Block>

      {!settling && <PlayingNow />}

      <section className="px-0 py-4">
        <h3 className="mb-1 px-rk-x font-rk-display text-[0.8125rem] font-extrabold uppercase leading-none tracking-[.07em] text-rk-fg-muted">
          {t("common.whoToFollow")}
        </h3>
        {settling ? (
          <div className="space-y-3 px-rk-x pt-3">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : suggestions?.length ? (
          suggestions.map((u) => <FollowRow key={u.uuid} user={u} />)
        ) : (
          <p className="px-rk-x pt-2 text-[0.875rem] text-rk-fg-muted">{t("common.followedEveryone")}</p>
        )}
      </section>
    </div>
  )
}
