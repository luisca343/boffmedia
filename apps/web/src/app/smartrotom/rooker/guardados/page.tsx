"use client"

import { useMemo } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { Button, EmptyState, FeedSkeleton, PostSkeleton } from "../_components/ui"
import { PostCard } from "../_components/PostCard"
import { useBookmarks, useRookerUuid } from "../_hooks/queries"
import { mergeById } from "../_utils/pages"

/**
 * Guardados: the trinos the reader bookmarked, newest first, paged like the nido.
 *
 * Taking a bookmark off (from the row's own button) drops the row at once: the toggle
 * patches the cached post to `bookmark: false`, and a saved list only holds saved trinos.
 * The list is the reader's alone; the API takes the owner from the session.
 */
export default function GuardadosPage() {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  const feed = useBookmarks()
  const posts = useMemo(() => mergeById(feed.data?.pages).filter((p) => p.me?.bookmark !== false), [feed.data])

  if (!uuid) {
    return (
      <div>
        <h1 className="sr-only">{t("saved.title")}</h1>
        <EmptyState icon="bookmark" title={t("common.loginRequiredTitle")} body={t("saved.loggedOutBody")} />
      </div>
    )
  }

  return (
    <div>
      <h1 className="sr-only">{t("saved.title")}</h1>

      {feed.isLoading ? (
        <FeedSkeleton rows={4} />
      ) : feed.isError && !posts.length ? (
        <EmptyState
          icon="close"
          title={t("feed.error.title")}
          body={t("feed.error.fallbackBody")}
          action={
            <Button variant="accent" onClick={() => feed.refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : posts.length ? (
        <>
          {posts.map((p, i) => (
            <PostCard key={p.id} post={p} last={i === posts.length - 1 && !feed.hasNextPage} />
          ))}
          {feed.isFetchingNextPage && (
            <div aria-busy="true">
              <PostSkeleton />
            </div>
          )}
          {feed.hasNextPage && (
            <div className="p-5 text-center">
              <Button variant="neutral" onClick={() => feed.fetchNextPage()} loading={feed.isFetchingNextPage}>
                {t("feed.more")}
              </Button>
            </div>
          )}
        </>
      ) : (
        <EmptyState
          icon="bookmark"
          title={t("saved.empty.title")}
          body={t("saved.empty.body")}
          action={
            <Link
              href="/smartrotom/rooker"
              className="inline-flex h-10 items-center rounded-rk border border-rk-line-strong px-4 text-[0.875rem] font-bold text-rk-fg transition-colors hover:bg-rk-elevated"
            >
              {t("saved.empty.cta")}
            </Link>
          }
        />
      )}
    </div>
  )
}
