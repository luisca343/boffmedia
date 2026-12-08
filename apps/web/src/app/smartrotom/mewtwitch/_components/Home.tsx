"use client"

import { useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useTopStreams } from "../_hooks/useTwitch"
import { CategoryRail } from "./CategoryRail"
import { LiveWall, useWallView } from "./LiveWall"
import { RegionPanel } from "./RegionPanel"
import { useTwitchStatus } from "./shell/status"
import { Button, RowsSkeleton, StatePanel, StreamTable } from "./ui"

/**
 * Twitch-Home: the server's live wall above (D-44; absent when nobody of the
 * server is on air and nothing is scheduled), the directory of Twitch (a real
 * table with a bar per row and Cargar 24 más) and the categories strip. A
 * failure reads "Twitch no responde", never "no hay directos".
 */
export function Home() {
  const t = useTranslations("mewtwitch.home")
  const ts = useTranslations("mewtwitch.states")
  const online = useOnline()
  const top = useTopStreams()
  const wall = useWallView()

  const seen = new Set<string>()
  const streams = (top.data?.pages ?? []).flatMap((p) => p.items).filter((s) => !seen.has(s.id) && !!seen.add(s.id))
  const state = toRegionState(top, streams.length === 0, online)

  const status =
    state.kind !== "ready"
      ? null
      : wall.live.length > 0
        ? t("statusWall", { server: wall.live.length, count: streams.length })
        : t("status", { count: streams.length })
  useTwitchStatus(status)

  return (
    <div className="mx-auto w-full max-w-mtw-page box-border flex flex-col gap-10 px-mtw-gutter pb-16 pt-7 mtw-short:pt-5 mtw-short:gap-8">
      <LiveWall />
      <section id="mtw-directory" className="flex scroll-mt-4 flex-col gap-3">
        {/* The wall owns the h1 when it is on screen; otherwise the directory is the page's heading. */}
        {wall.visible ? (
          <h2 className="m-0 font-mtw-display text-mtw-h2 text-mtw-ink">{t("directory")}</h2>
        ) : (
          <h1 className="m-0 font-mtw-display text-mtw-h2 text-mtw-ink">{t("directory")}</h1>
        )}
        {state.kind === "loading" && (
          <RowsSkeleton label={ts("loadingStreams")} caption={t("loadingCaption", { count: 24 })} />
        )}
        {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
        {state.kind === "empty" && (
          <StatePanel
            kind="empty"
            title={t("emptyTitle")}
            body={t("emptyBody")}
            actions={
              <Button variant="outline" onClick={() => void top.refetch()}>
                {ts("retry")}
              </Button>
            }
          />
        )}
        {state.kind === "ready" && (
          <>
            <StreamTable streams={streams} rank label={t("directory")} />
            {top.isFetchNextPageError && (
              <p role="alert" className="m-0 self-center text-mtw-body text-mtw-live-text">
                {t("moreError")}
              </p>
            )}
            {top.hasNextPage && (
              <Button
                variant="outline"
                className="self-center"
                disabled={top.isFetchingNextPage}
                onClick={() => void top.fetchNextPage()}
              >
                {top.isFetchingNextPage ? t("loadingMore") : t("loadMore", { count: 24 })}
              </Button>
            )}
          </>
        )}
      </section>
      <CategoryRail />
    </div>
  )
}
