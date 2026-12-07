"use client"

import { useTranslations } from "next-intl"
import { isMediaSourceError } from "@/components/smartrotom/behavior/media/sourceFetch"
import { useComments } from "../../_hooks/useYoutube"
import { useVideoFormat } from "../../_hooks/useVideoFormat"
import { relativeTime } from "../../_utils/youtube"
import { Avatar, Button, Skeleton, TextButton } from "../../_components/ui"
import type { YtComment } from "../../types"

function Comment({ c }: { c: YtComment }) {
  const f = useVideoFormat()
  const likes = f.count("likes", c.likes)
  return (
    <div className="flex items-start gap-3">
      <Avatar kind="external" size={40} src={c.authorAvatar} name={c.author} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-2 text-mtb-meta">
          <span className="font-semibold text-mtb-ink">{c.author}</span>
          <span className="text-mtb-ink-3">{relativeTime(c.publishedAt, f.locale)}</span>
        </span>
        <p className="m-0 whitespace-pre-line text-mtb-body text-mtb-ink-soft [overflow-wrap:anywhere]">{c.text}</p>
        {likes && c.likes > 0 && <span className="text-mtb-small text-mtb-ink-3">{likes}</span>}
      </div>
    </div>
  )
}

/**
 * YouTube's comments, read only. Four states of its own: loading, comments
 * off, a failure (never shown as empty) and truly none.
 */
export function Comments({ videoId }: { videoId: string }) {
  const t = useTranslations("mewtube.watch")
  const query = useComments(videoId)
  const items = query.data?.pages.flatMap((p) => p.items) ?? []
  const disabled = query.isError && isMediaSourceError(query.error) && query.error.code === "comments_disabled"

  return (
    <section aria-labelledby="mtb-comments" className="flex flex-col gap-5">
      <h2 id="mtb-comments" className="m-0 font-mtb-display text-mtb-h3 text-mtb-ink">
        {t("comments")}
      </h2>
      {query.isPending && (
        <div role="status" aria-busy="true" aria-label={t("commentsLoading")} className="flex flex-col gap-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="flex gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3 w-1/4" />
                <Skeleton className="h-3.5 w-4/5" />
              </div>
            </div>
          ))}
        </div>
      )}
      {disabled && <p className="m-0 text-mtb-meta text-mtb-ink-3">{t("commentsOff")}</p>}
      {query.isError && !disabled && items.length === 0 && (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-x-3 text-mtb-meta text-mtb-bad">
          {t("commentsError")}
          <TextButton onClick={() => void query.refetch()}>{t("retry")}</TextButton>
        </p>
      )}
      {query.isSuccess && items.length === 0 && <p className="m-0 text-mtb-meta text-mtb-ink-3">{t("commentsNone")}</p>}
      {items.map((c) => (
        <Comment key={c.id} c={c} />
      ))}
      {query.isFetchNextPageError && (
        <p role="alert" className="m-0 flex flex-wrap items-center gap-x-3 text-mtb-meta text-mtb-bad">
          {t("commentsError")}
          <TextButton onClick={() => void query.fetchNextPage()}>{t("retry")}</TextButton>
        </p>
      )}
      {query.hasNextPage && (
        <Button
          variant="quiet"
          className="self-start"
          disabled={query.isFetchingNextPage}
          aria-busy={query.isFetchingNextPage}
          onClick={() => void query.fetchNextPage()}
        >
          {t("commentsMore")}
        </Button>
      )}
    </section>
  )
}
