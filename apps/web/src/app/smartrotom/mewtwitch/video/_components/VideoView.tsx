"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useUsersByIds, useVideo } from "../../_hooks/useTwitch"
import { useRecordWatch } from "../../_hooks/useRecordWatch"
import { useTwitchPlayerHost } from "../../_components/player/TwitchPlayerProvider"
import { formatDuration } from "../../_utils/format"
import { MEWTWITCH_BASE } from "../../_utils/twitch"
import { PlayerFrame } from "../../_components/PlayerFrame"
import { RegionPanel } from "../../_components/RegionPanel"
import { useTwitchStatus } from "../../_components/shell/status"
import { Avatar, BlockSkeleton, Button, CopyLinkButton, StatePanel, TextLink } from "../../_components/ui"

/** A past broadcast (S-45): the same frame as a clip, with its channel row and one meta line. */
export function VideoView({ id }: { id: string }) {
  const t = useTranslations("mewtwitch.vod")
  const ts = useTranslations("mewtwitch.states")
  const { number, timeAgoLong } = useFormat()
  const online = useOnline()
  const video = useVideo(id)
  const v = video.data ?? undefined
  const { record, ready } = useRecordWatch()
  const { close: closeDock } = useTwitchPlayerHost()
  // Clips and VODs are plain iframes: opening one replaces a docked stream (one audio source, B-48).
  useEffect(() => {
    closeDock()
  }, [closeDock])
  const owner = useUsersByIds(v ? [v.user_id] : [])
  const channel = owner.data?.[0]
  const state = toRegionState(video, video.status === "success" && !video.data, online)
  useTwitchStatus(v ? t("status", { name: v.user_name }) : null)

  useEffect(() => {
    if (ready && v && channel) {
      record({ id: v.id, kind: "vod", login: v.user_login, name: v.user_name, title: v.title, avatar: channel.profile_image_url })
    }
  }, [v?.id, channel?.id, ready, record])

  return (
    <div className="box-border flex flex-col gap-4 px-mtw-gutter pb-16 pt-5">
      {state.kind === "loading" && <BlockSkeleton label={ts("loadingVideo")} />}
      {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
      {state.kind === "empty" && (
        <StatePanel
          kind="unavailable"
          title={t("unavailableTitle")}
          body={t("unavailableBody")}
          actions={
            <Button variant="primary" href={MEWTWITCH_BASE}>
              {t("backHome")}
            </Button>
          }
        />
      )}
      {state.kind === "ready" && v && (
        <>
          <PlayerFrame
            src={(host) => `https://player.twitch.tv/?video=v${encodeURIComponent(v.id)}&parent=${host}&autoplay=false`}
            title={v.title}
            thumb={v.thumbnail_url}
            href={v.url}
          />
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-3">
              <Avatar kind="external" size={40} src={channel?.profile_image_url} name={v.user_name} decorative />
              <Link
                href={`${MEWTWITCH_BASE}/user/${v.user_login}`}
                className="block min-h-8 truncate text-mtw-name leading-8 text-mtw-ink transition-colors hover:text-mtw-pick-soft"
              >
                {v.user_name}
              </Link>
            </div>
            <h1 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink [text-wrap:balance]">{v.title}</h1>
            <p className="m-0 text-mtw-meta text-mtw-ink-3">
              {[t("views", { count: v.view_count, display: number(v.view_count) }), formatDuration(v.duration), timeAgoLong(v.created_at)]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <TextLink href={`${MEWTWITCH_BASE}/user/${v.user_login}`}>{t("viewChannel")}</TextLink>
            <div className="mt-1">
              <CopyLinkButton url={v.url} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
