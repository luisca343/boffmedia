"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { EmptyState, FeedSkeleton, SearchBar, Skeleton } from "../_components/ui"
import { PostCard } from "../_components/PostCard"
import { FollowRow } from "../_components/FollowRow"
import { useSearch, useSuggestions, useTrends } from "../_hooks/queries"
import { useFormat } from "../_hooks/useFormat"

function Heading({ title, aside, ruled }: { title: string; aside?: string; ruled?: boolean }) {
  return (
    <h2
      className={cn(
        "flex items-center justify-between gap-2 px-rk-x pb-2 pt-4 font-rk-display text-[0.8125rem] font-extrabold uppercase leading-none tracking-[.07em] text-rk-fg-muted",
        ruled && "border-t border-rk-line",
      )}
    >
      {title}
      {aside && <span className="text-[0.78125rem] font-medium normal-case tracking-normal">{aside}</span>}
    </h2>
  )
}

/**
 * Explorar: discovery when there is no query, search results when there is.
 *
 * The query lives in the URL (`?q=`), so a search is linkable and survives a reload; the
 * field seeds itself from it and then searches as you type without pushing history on
 * every keystroke. A trend or a tag result searches `#tag` (the API drops the `#`).
 * Result rows for trainers open their profile in the pane and carry Seguir / Siguiendo from
 * the server's own flag for the reader, so a person already followed never offers Seguir.
 */
function SearchInner() {
  const t = useTranslations("rooker")
  const { fmt } = useFormat()
  const params = useSearchParams()
  const [q, setQ] = useState(params.get("q") ?? "")
  // The search field is uncontrolled; bumping this remounts it with the new `q` as its text.
  const [seed, setSeed] = useState(0)
  // A #tag link inside the results only changes the URL: follow it into the field.
  const urlQ = params.get("q") ?? ""
  useEffect(() => {
    setQ(urlQ)
    setSeed((n) => n + 1)
  }, [urlQ])
  const term = q.trim()

  const { data: results, isLoading: searching } = useSearch(term)
  const { data: trends, isLoading: trendsLoading } = useTrends(10)
  const { data: suggestions } = useSuggestions(5)

  const searchable = term.length >= 2
  const top = Math.max(1, ...(trends ?? []).map((x) => x.posts))
  const searchTag = (tag: string) => {
    setQ(`#${tag}`)
    setSeed((n) => n + 1)
  }
  const tagHref = (tag: string) => `/smartrotom/rooker/buscar?q=${encodeURIComponent(`#${tag}`)}`

  return (
    <div className="rk-pane">
      <div className="sticky top-0 z-30 border-b border-rk-line bg-rk-nav px-rk-x py-2.5 backdrop-blur-md">
        <SearchBar key={seed} defaultValue={q} onChange={setQ} />
      </div>

      {!searchable ? (
        <>
          <Heading title={t("search.trendsTitle")} aside={t("idle.last7")} />

          {trendsLoading ? (
            <div className="space-y-3 px-rk-x pb-4">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
          ) : trends?.length ? (
            <ol className="grid grid-cols-2 gap-x-2 pb-2 rkp-470:grid-cols-1">
              {trends.map((trend, i) => (
                <li key={trend.tag}>
                  <Link
                    href={tagHref(trend.tag)}
                    onClick={() => searchTag(trend.tag)}
                    className="flex items-center gap-3 px-rk-x py-2.5 transition-colors hover:bg-rk-elevated"
                  >
                    <span className="w-4 flex-none text-center text-[0.8125rem] font-bold text-rk-fg-muted">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.9375rem] font-bold text-rk-fg">#{trend.tag}</span>
                      <span className="block text-[0.78125rem] text-rk-fg-muted">
                        {t("common.postsCount", { formatted: fmt(trend.posts), count: trend.posts })}
                      </span>
                    </span>
                    <span aria-hidden="true" className="h-1 w-12 flex-none overflow-hidden rounded-full bg-rk-line">
                      <span
                        className="block h-full rounded-full bg-rk-accent"
                        style={{ width: `${Math.max(8, Math.round((trend.posts / top) * 100))}%` }}
                      />
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="px-rk-x pb-5 pt-1 text-[0.875rem] leading-relaxed text-rk-fg-muted">{t("search.trendsEmpty")}</p>
          )}

          <Heading title={t("common.whoToFollow")} ruled />
          {suggestions?.length ? (
            suggestions.map((u) => <FollowRow key={u.uuid} user={u} />)
          ) : (
            <p className="px-rk-x pb-5 pt-1 text-[0.875rem] text-rk-fg-muted">{t("common.followedEveryone")}</p>
          )}
        </>
      ) : searching ? (
        <FeedSkeleton rows={4} />
      ) : results && (results.users.length || results.posts.length || results.tags.length) ? (
        <>
          {results.users.length > 0 && (
            <>
              <Heading title={t("search.resultsUsersTitle")} />
              {results.users.map((u) => (
                <FollowRow key={u.uuid} user={u} isFollowing={u.isFollowing} />
              ))}
            </>
          )}

          {results.tags.length > 0 && (
            <>
              <Heading title={t("search.resultsTagsTitle")} ruled />
              {results.tags.map((tag) => (
                <Link
                  key={tag.tag}
                  href={tagHref(tag.tag)}
                  onClick={() => searchTag(tag.tag)}
                  className="block px-rk-x py-2.5 transition-colors hover:bg-rk-elevated"
                >
                  <div className="text-[0.9375rem] font-bold text-rk-fg">#{tag.tag}</div>
                  <div className="text-[0.78125rem] text-rk-fg-muted">
                    {t("common.postsCount", { formatted: fmt(tag.posts), count: tag.posts })}
                  </div>
                </Link>
              ))}
            </>
          )}

          {results.posts.length > 0 && (
            <>
              <Heading title={t("search.resultsPostsTitle")} ruled />
              {results.posts.map((p, i) => (
                <PostCard key={p.id} post={p} last={i === results.posts.length - 1} />
              ))}
            </>
          )}
        </>
      ) : (
        <EmptyState icon="search" title={t("search.noResults.title", { term })} body={t("search.noResults.body")} />
      )}
    </div>
  )
}

export default function BuscarPage() {
  // `useSearchParams` suspends during prerender; without this boundary the whole route
  // would opt out of static generation with a build-time warning.
  return (
    <Suspense fallback={<FeedSkeleton rows={4} />}>
      <SearchInner />
    </Suspense>
  )
}
