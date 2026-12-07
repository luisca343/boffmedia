"use client"

import { useEffect } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useClip, useUsersByIds } from "../../_hooks/useTwitch"
import { useRecordWatch } from "../../_hooks/useRecordWatch"
import { useTwitchPlayerHost } from "../../_components/player/TwitchPlayerProvider"
import { formatSeconds } from "../../_utils/format"
import { clipsHref } from "../../_utils/clipsPlan"
import { MEWTWITCH_BASE } from "../../_utils/twitch"
import { PlayerFrame } from "../../_components/PlayerFrame"
import { RegionPanel } from "../../_components/RegionPanel"
import { useTwitchStatus } from "../../_components/shell/status"
import { Avatar, BlockSkeleton, Button, CopyLinkButton, StatePanel, TextLink } from "../../_components/ui"

/** A clip (S-45): the capped embed under a pending bar, the channel row and one meta line. */
export function ClipView({ id }: { id: string }) {
  const t = useTranslations("mewtwitch.clip")
  const ts = useTranslations("mewtwitch.states")
  const { number, timeAgoLong } = useFormat()
  const online = useOnline()
  const clip = useClip(id)
  const c = clip.data ?? undefined
  const { record, ready } = useRecordWatch()
  const { close: closeDock } = useTwitchPlayerHost()
  // Clips and VODs are plain iframes: opening one replaces a docked stream (one audio source, B-48).
  useEffect(() => {
    closeDock()
  }, [closeDock])
  const owner = useUsersByIds(c ? [c.broadcaster_id] : [])
  const channel = owner.data?.[0]
  const state = toRegionState(clip, clip.status === "success" && !clip.data, online)
  useTwitchStatus(c ? t("status", { name: c.broadcaster_name }) : null)

  useEffect(() => {
    if (ready && c && channel) {
      record({ id: c.id, kind: "clip", login: channel.login, name: c.broadcaster_name, title: c.title, avatar: channel.profile_image_url })
    }
  }, [c?.id, channel?.id, ready, record])

  return (
    <div className="box-border flex flex-col gap-4 px-mtw-gutter pb-16 pt-5">
      {state.kind === "loading" && <BlockSkeleton label={ts("loadingClip")} />}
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
      {state.kind === "ready" && c && (
        <>
          <PlayerFrame
            src={(host) => `https://clips.twitch.tv/embed?clip=${encodeURIComponent(c.id)}&parent=${host}&autoplay=false`}
            title={c.title}
            thumb={c.thumbnail_url}
            href={c.url}
          />
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-3">
              <Avatar kind="external" size={40} src={channel?.profile_image_url} name={c.broadcaster_name} decorative />
              {channel ? (
                <Link
                  href={`${MEWTWITCH_BASE}/user/${channel.login}`}
                  className="block min-h-8 truncate text-mtw-name leading-8 text-mtw-ink transition-colors hover:text-mtw-pick-soft"
                >
                  {c.broadcaster_name}
                </Link>
              ) : (
                <span className="text-mtw-name text-mtw-ink">{c.broadcaster_name}</span>
              )}
            </div>
            <h1 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink [text-wrap:balance]">{c.title}</h1>
            <p className="m-0 text-mtw-meta text-mtw-ink-3">
              {[
                t("views", { count: c.view_count, display: number(c.view_count) }),
                formatSeconds(c.duration),
                timeAgoLong(c.created_at),
                c.creator_name ? t("clippedBy", { name: c.creator_name }) : "",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {channel && <TextLink href={`${MEWTWITCH_BASE}/user/${channel.login}`}>{t("viewChannel")}</TextLink>}
            <div className="mt-1 flex flex-wrap items-center gap-3">
              {channel && (
                <Button variant="outline" href={clipsHref("channel", { login: channel.login })}>
                  {t("moreFrom", { name: c.broadcaster_name })}
                </Button>
              )}
              <CopyLinkButton url={c.url} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
