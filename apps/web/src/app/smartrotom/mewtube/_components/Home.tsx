"use client"

import { useLocale, useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useServerRails } from "../_hooks/queries"
import { useChannelAvatars, useTrending } from "../_hooks/useYoutube"
import { regionName, regionOf } from "../_utils/region"
import { ContinueRail } from "./ContinueRail"
import { Featured } from "./Featured"
import { RegionPanel } from "./RegionPanel"
import { ServerRails } from "./ServerRails"
import { VideoRail } from "./VideoRail"
import { WeeklyRanking } from "./WeeklyRanking"
import { Button, ShelfSkeleton, Skeleton, StatePanel } from "./ui"

function HeroSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="flex flex-wrap items-center gap-x-12 gap-y-8">
      <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-5">
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-14 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
      <Skeleton className="aspect-video min-w-0 flex-[1.35_1_520px] rounded-mtb-2xl" />
    </div>
  )
}

/**
 * Main, top to bottom (D-43): featured, Seguir viendo, Lo más visto esta
 * semana, Hecho en Boffmedia, Creadores del servidor, Tendencias en YouTube. The server's rails and the trending call are
 * independent queries: either can fail or be empty without hiding the other.
 * The featured slot takes the server's pick, and keeps the most-viewed trending
 * video as its stand-in when the server has none.
 */
export function Home() {
  const t = useTranslations("mewtube.home")
  const ts = useTranslations("mewtube.states")
  const locale = useLocale()
  const online = useOnline()
  const region = regionOf(locale)
  const trending = useTrending(region, locale)
  const rails = useServerRails()
  const data = trending.data
  const channelIds = data ? [data.featured, ...data.rail].flatMap((v) => (v ? [v.snippet.channelId] : [])) : []
  const avatars = useChannelAvatars(channelIds)
  const country = regionName(region, locale)

  const railsData = rails.data
  const hasMade = !!railsData && railsData.replays.length + railsData.guides.length + railsData.creators.length > 0
  const railsState = toRegionState(rails, !railsData || (!hasMade && !railsData.featured), online)
  const serverFeatured = railsData?.featured ?? null
  const trendState = toRegionState(trending, !data?.featured, online)

  // Trending stands in for the featured slot only until the server has a pick.
  const standIn = !serverFeatured && trendState.kind === "ready" && !!data?.featured
  const railVideos = standIn
    ? (data?.rail ?? [])
    : data
      ? [data.featured, ...data.rail].flatMap((v) => (v ? [v] : []))
      : []
  // With nothing from the server, the trending state owns the top slot, as it did before the server rails existed.
  const trendPanelOnTop = !serverFeatured && !hasMade && railsState.kind !== "error" && railsState.kind !== "loading"

  return (
    <div className="mx-auto box-border flex max-w-mtb-page flex-col gap-14 px-mtb-gutter pb-[72px] pt-10">
      {railsState.kind === "loading" && (
        <>
          <HeroSkeleton label={ts("loadingVideos")} />
          <ShelfSkeleton label={ts("loadingVideos")} count={8} />
        </>
      )}
      {serverFeatured && <Featured server={serverFeatured} />}
      {standIn && railsState.kind !== "loading" && data?.featured && <Featured video={data.featured} />}
      {trendPanelOnTop && trendState.kind === "loading" && <HeroSkeleton label={ts("loadingVideos")} />}
      {trendPanelOnTop && (trendState.kind === "error" || trendState.kind === "offline") && (
        <RegionPanel state={trendState} />
      )}
      {trendPanelOnTop && trendState.kind === "empty" && (
        <StatePanel
          kind="empty"
          title={t("emptyTitle")}
          body={t("emptyBody")}
          actions={
            <Button variant="outline" onClick={() => void trending.refetch()}>
              {ts("retry")}
            </Button>
          }
        />
      )}
      <ContinueRail />
      <WeeklyRanking />
      <ServerRails state={railsState} rails={railsData} />
      {railsState.kind !== "loading" && (
        <>
          {!trendPanelOnTop && trendState.kind === "loading" && <ShelfSkeleton label={ts("loadingVideos")} count={8} />}
          {!trendPanelOnTop &&
            railsState.kind !== "error" &&
            (trendState.kind === "error" || trendState.kind === "offline") && <RegionPanel state={trendState} />}
          {trendState.kind === "ready" && railVideos.length > 0 && (
            <VideoRail
              title={t("trending")}
              suffix={country ? `· ${country}` : undefined}
              videos={railVideos}
              channels={avatars.data}
            />
          )}
        </>
      )}
    </div>
  )
}
