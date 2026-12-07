"use client"

import { useMemo } from "react"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useSearch } from "../../_hooks/useYoutube"
import { useVideoFormat } from "../../_hooks/useVideoFormat"
import { useWatched } from "../../_hooks/useWatched"
import { RegionPanel } from "../../_components/RegionPanel"
import { SEARCH_INPUT_ID } from "../../_components/shell/TubeBar"
import { Button, ChannelRow, FollowButton, PlaylistRow, RowsSkeleton, StatePanel, TextButton, VideoRow } from "../../_components/ui"
import type { PlaylistInfo } from "../../types"
import {
  MEWTUBE_BASE,
  channelAvatarOf,
  formatDuration,
  thumbOf,
  videoIdFromThumb,
  videoIdOf,
} from "../../_utils/youtube"
import { LiveNowAside } from "./LiveNowAside"
import { ServerResults } from "./ServerResults"

/** Moves focus into the header field that holds the query, so the viewer can edit it. */
function focusSearchField() {
  const el = document.getElementById(SEARCH_INPUT_ID) as HTMLInputElement | null
  el?.focus()
  el?.select()
}

/**
 * Search, phase 1: «q» over a hairline; the YouTube results (videos and
 * channels in YouTube's order) beside the aside with the live MewTwitch card
 * and the playlists. No count, no type tabs, no filters (AM-04). An empty
 * query is the start state, not an error. "En Boffmedia" sits above the YouTube
 * results when the server has a match; ?scope=server shows only that block and
 * never calls YouTube.
 */
export function SearchView({ q }: { q: string }) {
  const t = useTranslations("mewtube.search")
  const f = useVideoFormat()
  const watched = useWatched()
  const online = useOnline()
  const serverOnly = useSearchParams().get("scope") === "server"
  const search = useSearch(q, !serverOnly)

  const pages = search.data?.pages
  const results = useMemo(() => pages?.flatMap((p) => p.results) ?? [], [pages])
  const channels = useMemo(() => Object.assign({}, ...(pages?.map((p) => p.channels) ?? [])), [pages])
  const playlists = useMemo(() => {
    const seen = new Set<string>()
    const out: PlaylistInfo[] = []
    for (const p of pages ?? []) {
      for (const pl of p.playlists) {
        if (!seen.has(pl.id)) {
          seen.add(pl.id)
          out.push(pl)
        }
      }
    }
    return out
  }, [pages])

  if (!q) {
    return (
      <div className="mx-auto box-border max-w-mtb-page px-mtb-gutter pb-[72px] pt-10">
        <StatePanel
          kind="empty"
          title={t("startTitle")}
          body={t("startBody")}
          actions={
            <Button variant="accent" onClick={focusSearchField}>
              {t("startAction")}
            </Button>
          }
        />
      </div>
    )
  }

  const state = toRegionState(search, results.length === 0 && playlists.length === 0, online)

  return (
    <div className="mx-auto box-border flex max-w-mtb-page flex-col gap-6 px-mtb-gutter pb-[72px] pt-10">
      <div className="border-b border-mtb-line pb-4">
        <h1 className="m-0 font-mtb-display text-mtb-display text-mtb-ink [overflow-wrap:anywhere]">
          {t("heading", { q })}
        </h1>
      </div>
      <div className="flex flex-wrap items-start gap-10">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-10">
          <ServerResults q={q} only={serverOnly} />
          {!serverOnly && (
            <section className="flex min-w-0 flex-col gap-4">
              <h2 className="m-0 font-mtb text-mtb-meta font-semibold text-mtb-ink-3">{t("resultsTitle")}</h2>
              {state.kind === "loading" && <RowsSkeleton label={t("loading")} />}
              {(state.kind === "error" || state.kind === "offline") && (
                <RegionPanel
                  state={state}
                  extra={
                    <Button variant="quiet" href={MEWTUBE_BASE}>
                      {t("serverSeeAll")}
                    </Button>
                  }
                />
              )}
              {state.kind === "empty" && (
                <StatePanel
                  kind="empty"
                  title={t("emptyTitle", { q })}
                  body={t("emptyBody")}
                  actions={
                    <>
                      <Button variant="accent" onClick={focusSearchField}>
                        {t("emptyAction")}
                      </Button>
                      <Button variant="quiet" href={`${MEWTUBE_BASE}/search?q=${encodeURIComponent(q)}&scope=server`}>
                        {t("serverOnly")}
                      </Button>
                    </>
                  }
                />
              )}
              {state.kind === "ready" && (
                <>
                  {results.map((r) => {
                    if (r.kind === "channel") {
                      const c = r.channel
                      const hidden = c.statistics.hiddenSubscriberCount
                      return (
                        <ChannelRow
                          key={`c-${c.id}`}
                          href={`${MEWTUBE_BASE}/channel/${c.id}`}
                          name={c.snippet.title}
                          avatar={channelAvatarOf(c, true)}
                          meta={hidden ? undefined : f.count("subscribers", c.statistics.subscriberCount)}
                          action={<FollowButton channelId={c.id} />}
                        />
                      )
                    }
                    const v = r.video
                    const id = videoIdOf(v)
                    const owner = channels[v.snippet.channelId]
                    return (
                      <VideoRow
                        key={`v-${id}`}
                        href={`${MEWTUBE_BASE}/video/${id}`}
                        thumb={thumbOf(v)}
                        title={v.snippet.title}
                        duration={formatDuration(v.contentDetails?.duration)}
                        meta={[f.meta(v), watched.label(id)].filter(Boolean).join(" · ")}
                        progress={watched.progressOf(id)}
                        description={v.snippet.description}
                        channelName={v.snippet.channelTitle}
                        channelHref={`${MEWTUBE_BASE}/channel/${v.snippet.channelId}`}
                        channelAvatar={owner ? channelAvatarOf(owner) : undefined}
                      />
                    )
                  })}
                  {search.isFetchNextPageError && (
                    <p role="alert" className="m-0 flex flex-wrap items-center gap-x-3 text-mtb-meta text-mtb-bad">
                      {t("loadMoreError")}
                      <TextButton onClick={() => void search.fetchNextPage()}>{t("retry")}</TextButton>
                    </p>
                  )}
                  {search.hasNextPage && (
                    <Button
                      variant="quiet"
                      className="self-start"
                      disabled={search.isFetchingNextPage}
                      aria-busy={search.isFetchingNextPage}
                      onClick={() => void search.fetchNextPage()}
                    >
                      {t("loadMore")}
                    </Button>
                  )}
                </>
              )}
            </section>
          )}
        </div>
        <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-8">
          <LiveNowAside q={q} />
          {playlists.length > 0 && (
            <section className="flex flex-col gap-1">
              <h2 className="m-0 mb-2 font-mtb-display text-mtb-h4 text-mtb-ink">{t("lists")}</h2>
              {playlists.flatMap((pl) => {
                const first = videoIdFromThumb(thumbOf(pl))
                if (!first) return []
                return [
                  <PlaylistRow
                    key={pl.id}
                    href={`${MEWTUBE_BASE}/video/${first}?list=${encodeURIComponent(pl.id)}`}
                    thumb={thumbOf(pl)}
                    title={pl.snippet.title}
                    meta={
                      pl.contentDetails?.itemCount
                        ? t("playlistMeta", {
                            channel: pl.snippet.channelTitle,
                            count: pl.contentDetails.itemCount,
                          })
                        : pl.snippet.channelTitle
                    }
                  />,
                ]
              })}
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
