"use client"

import { useTranslations } from "next-intl"
import { useHistory } from "@/components/smartrotom/behavior/media/libraryQueries"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useVideosByIds } from "../_hooks/queries"
import { useChannelAvatars } from "../_hooks/useYoutube"
import { formatClock, watchedPercent } from "../_utils/progress"
import { MEWTUBE_BASE, channelAvatarOf, formatDuration, thumbOf, videoIdOf } from "../_utils/youtube"
import { RegionPanel } from "./RegionPanel"
import { I, SectionHeader, VideoCard } from "./ui"

const SHOWN = 4

/** "Seguir desde 17:02" over the thumbnail (Main F3); the card itself is the link. */
function ResumeLabel({ seconds }: { seconds: number }) {
  const t = useTranslations("mewtube.library")
  return (
    <span className="absolute bottom-4 left-3 flex h-9 items-center gap-2 rounded-mtb-md bg-mtb-accent px-3.5 font-mtb-display text-mtb-meta font-semibold text-mtb-accent-ink">
      <I.play size={14} />
      {t("resumeFrom", { time: formatClock(seconds) })}
    </span>
  )
}

/**
 * "Seguir viendo" on Main (D-43, F3): the player's unfinished videos, newest
 * first, each with its ResumeBar and "Seguir desde m:ss". Only a player has
 * positions, so everyone else gets no rail; with nothing to continue the rail
 * is absent too. A failed read is an error box, never an empty rail.
 */
export function ContinueRail({ library }: { library?: boolean } = {}) {
  const t = useTranslations("mewtube.library")
  const tc = useTranslations("mewtube.common")
  const online = useOnline()
  const { kind } = useMediaIdentity()
  const history = useHistory("youtube", { resumable: true, limit: SHOWN })

  const entries = (history.data?.pages[0]?.items ?? []).filter((e) => (e.itemKind as string) === "video").slice(0, SHOWN)
  const ids = entries.map((e) => e.itemId)
  const videos = useVideosByIds(ids)
  const avatars = useChannelAvatars((videos.data ?? []).map((v) => v.snippet.channelId))

  if (kind !== "player") return null
  const state = toRegionState(history, entries.length === 0, online)
  if (state.kind === "loading" || state.kind === "empty") return null
  // In Biblioteca the Historial section right below reads the same history and
  // reports the failure once; a second identical error box would only repeat it.
  if (library && (state.kind === "error" || state.kind === "offline")) return null

  const header = library ? (
    <SectionHeader title={t("continueTitle")} />
  ) : (
    <SectionHeader title={t("continueTitle")} linkLabel={t("openLibrary")} linkHref={`${MEWTUBE_BASE}/library`} />
  )
  if (state.kind === "error" || state.kind === "offline") {
    return (
      <section aria-label={t("continueTitle")} className="flex flex-col gap-5">
        {header}
        <RegionPanel state={state} />
      </section>
    )
  }
  const byId = new Map((videos.data ?? []).map((v) => [videoIdOf(v), v]))
  const cards = entries.flatMap((e) => {
    const v = byId.get(e.itemId)
    return v ? [{ e, v }] : []
  })
  if (cards.length === 0) return null

  const remaining = (e: (typeof entries)[number]): string => {
    const left = Math.max(0, (e.durationSec ?? 0) - (e.positionSec ?? 0))
    const h = Math.floor(left / 3600)
    const m = Math.round((left % 3600) / 60)
    const time = h > 0 ? tc("durationHm", { h, m }) : tc("durationM", { m: Math.max(1, m) })
    return t("remaining", { time })
  }

  return (
    <section aria-label={t("continueTitle")} className="flex flex-col gap-5">
      {header}
      <div className="grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr))]">
        {cards.map(({ e, v }) => {
          const owner = avatars.data?.[v.snippet.channelId]
          return (
            <VideoCard
              key={e.itemId}
              href={`${MEWTUBE_BASE}/video/${e.itemId}`}
              thumb={thumbOf(v)}
              title={v.snippet.title}
              duration={formatDuration(v.contentDetails?.duration)}
              channelName={v.snippet.channelTitle}
              channelHref={`${MEWTUBE_BASE}/channel/${v.snippet.channelId}`}
              channelAvatar={owner ? channelAvatarOf(owner) : undefined}
              meta={remaining(e)}
              progress={watchedPercent(e) ?? undefined}
              overlay={<ResumeLabel seconds={e.positionSec ?? 0} />}
            />
          )
        })}
      </div>
    </section>
  )
}
