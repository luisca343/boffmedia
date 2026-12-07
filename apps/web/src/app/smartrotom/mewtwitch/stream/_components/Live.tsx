"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { isLinkedLogin, useServerCreators } from "../../_hooks/queries"
import { useFollowerTotal, useStreamByLogin, useUserByLogin } from "../../_hooks/useTwitch"
import { useRecordWatch } from "../../_hooks/useRecordWatch"
import { useTwitchPlayerHost } from "../../_components/player/TwitchPlayerProvider"
import type { TwitchStream } from "../../types"
import { MEWTWITCH_BASE, elapsedHm, languageName } from "../../_utils/twitch"
import { RegionPanel } from "../../_components/RegionPanel"
import { useTwitchStatus } from "../../_components/shell/status"
import { Avatar, BlockSkeleton, BoffBadge, Button, FollowButton, Label, StatePanel, StatusTag } from "../../_components/ui"
import { ChatPanel } from "./ChatPanel"
import { StreamPlayer } from "./StreamPlayer"

/**
 * Twitch-Live, phase 1 (S-41, D-34): player, identity row, title, one follower
 * and language line, 'Acerca del canal', and the chat column at full height.
 * No readout tiles: viewers live in the player's tag, uptime in its clock.
 * Streaming state polls every 60 s: live turns into an ended panel in place.
 */
export function Live({ channel }: { channel: string }) {
  const t = useTranslations("mewtwitch.live")
  const ts = useTranslations("mewtwitch.states")
  const locale = useLocale()
  const { number } = useFormat()
  const online = useOnline()
  const user = useUserByLogin(channel)
  const stream = useStreamByLogin(channel, true)
  const followers = useFollowerTotal(user.data?.id ?? "", true)
  const creators = useServerCreators()
  const { record, ready } = useRecordWatch()
  const { claimRecord } = useTwitchPlayerHost()

  const live = stream.data ?? null
  const [seen, setSeen] = useState<TwitchStream | null>(null)
  const [endedAt, setEndedAt] = useState<number | null>(null)
  useEffect(() => {
    if (live) {
      setSeen(live)
      setEndedAt(null)
    } else if (seen && endedAt === null && stream.isSuccess) {
      setEndedAt(Date.now())
    }
  }, [live, seen, endedAt, stream.isSuccess])

  const u = user.data ?? undefined
  const name = u?.display_name || live?.user_name || seen?.user_name || channel
  const profile = u?.profile_image_url

  const userState = toRegionState(user, user.status === "success" && !user.data, online)
  const streamState = toRegionState(stream, false, online)

  useEffect(() => {
    // Once per visit: the provider remembers the id while the stream is docked, so expanding back does not record again.
    if (ready && live && u && claimRecord(live.id)) {
      record({ id: live.id, kind: "live", login: live.user_login, name: live.user_name, title: live.title, avatar: u.profile_image_url })
    }
  }, [live?.id, u?.id, ready, record, claimRecord])

  const isOffline = !live && !seen && userState.kind === "ready" && streamState.kind === "ready"
  useTwitchStatus(
    userState.kind !== "ready" ? null : isOffline ? t("statusOffline", { name }) : t("statusWatching", { name }),
  )

  const failed = userState.kind === "error" || userState.kind === "offline" ? userState : streamState.kind === "error" || streamState.kind === "offline" ? streamState : null

  if (failed) {
    return (
      <div className="p-5">
        <RegionPanel state={failed} />
      </div>
    )
  }
  if (userState.kind === "loading" || streamState.kind === "loading") {
    return (
      <div className="p-5">
        <BlockSkeleton label={ts("loadingStream")} />
      </div>
    )
  }
  if (userState.kind === "empty") {
    return (
      <div className="p-5">
        <StatePanel
          kind="unavailable"
          title={t("notFoundTitle")}
          body={t("notFoundBody")}
          actions={
            <Button variant="primary" href={MEWTWITCH_BASE}>
              {t("otherStreams")}
            </Button>
          }
        />
      </div>
    )
  }
  if (isOffline) {
    return (
      <div className="p-5">
        <StatePanel
          kind="unavailable"
          tag={<StatusTag>{t("tagOffline")}</StatusTag>}
          title={t("offlineTitle", { name })}
          body={t("offlineBody")}
          actions={
            <>
              <Button variant="primary" href={`${MEWTWITCH_BASE}/user/${channel.toLowerCase()}`}>
                {t("viewChannel")}
              </Button>
              <Button variant="outline" href={MEWTWITCH_BASE}>
                {t("otherStreams")}
              </Button>
            </>
          }
        />
      </div>
    )
  }

  const shown = live ?? seen
  const ended = !live
  // Square head and BOFF only for a channel the server linked to a player (D-42).
  const ofServer = isLinkedLogin(creators.data, shown?.user_login ?? channel)
  const language = languageName(shown?.language, locale)
  const followerCount = followers.data
  const line = [
    typeof followerCount === "number" ? t("followers", { count: followerCount, display: number(followerCount) }) : "",
    language,
  ]
    .filter(Boolean)
    .join(" · ")
  const about = u?.description?.trim()
  const onAir = shown && endedAt ? elapsedHm(shown.started_at, endedAt) : null

  return (
    <div className="grid grid-cols-[minmax(0,1fr)_theme(width.mtw-chat-sm)] max-[767px]:grid-cols-1 min-[1024px]:grid-cols-[minmax(0,1fr)_theme(width.mtw-chat)]">
      <div className="box-border flex min-w-0 flex-col gap-4 p-5 max-[1023px]:p-4 mtw-short:gap-[10px] mtw-short:pt-2 max-[1023px]:mtw-short:pt-2">
        {live ? (
          <StreamPlayer channel={channel} name={name} title={live.title} viewers={live.viewer_count} startedAt={live.started_at} poster={live.thumbnail_url} />
        ) : (
          <StatePanel
            kind="ended"
            tag={<StatusTag tone="pending">{t("tagEnded")}</StatusTag>}
            title={t("endedTitle")}
            body={onAir ? t("endedBody", { name, h: onAir.h, m: String(onAir.m).padStart(2, "0") }) : undefined}
            actions={
              <>
                <Button variant="primary" href={MEWTWITCH_BASE}>
                  {t("otherStreams")}
                </Button>
                <Button variant="outline" href={`${MEWTWITCH_BASE}/user/${channel.toLowerCase()}`}>
                  {t("viewChannel")}
                </Button>
              </>
            }
          />
        )}

        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Avatar kind={ofServer ? "player" : "external"} size={40} src={profile} name={name} decorative />
            <div className="flex min-w-0 flex-[1_1_120px] flex-col gap-0.5">
              <div className="flex min-w-0 items-center gap-2">
                <Link
                  href={`${MEWTWITCH_BASE}/user/${(shown?.user_login ?? channel).toLowerCase()}`}
                  className="block min-h-8 truncate text-mtw-name leading-8 text-mtw-ink transition-colors hover:text-mtw-pick-soft"
                >
                  {name}
                </Link>
                {ofServer && <BoffBadge />}
              </div>
              {shown?.game_id && (
                <Link
                  href={`${MEWTWITCH_BASE}/game/${shown.game_id}`}
                  className="block truncate text-mtw-meta text-mtw-pick-text transition-colors hover:text-mtw-pick-soft"
                >
                  {shown.game_name}
                </Link>
              )}
            </div>
            {u && <FollowButton channelId={u.id} />}
          </div>
          <h1 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink [text-wrap:balance]">{shown?.title}</h1>
          {line && <p className="m-0 text-mtw-meta text-mtw-ink-3">{line}</p>}
        </div>

        {about && (
          <section className="flex flex-col gap-1.5">
            <Label as="h2">{t("about")}</Label>
            <p className="m-0 max-w-[680px] whitespace-pre-line text-mtw-body text-mtw-ink-2">{about}</p>
          </section>
        )}
      </div>
      <ChatPanel channel={channel} ended={ended} />
    </div>
  )
}
