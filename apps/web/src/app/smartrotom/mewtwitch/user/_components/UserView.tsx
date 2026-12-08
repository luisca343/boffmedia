"use client"

import { useLocale, useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import {
  useChannelInfo,
  useFollowerTotal,
  useStreamByLogin,
  useUserByLogin,
  useUserVideos,
} from "../../_hooks/useTwitch"
import { useChannelClips } from "../../_hooks/useClips"
import { isLinkedLogin, useSchedule, useServerCreators } from "../../_hooks/queries"
import { clipsHref, topFeatured } from "../../_utils/clipsPlan"
import { nextSegment, usualSlot } from "../../_utils/schedule"
import { MEWTWITCH_BASE, languageName } from "../../_utils/twitch"
import { formatDays, formatWhen } from "../../_utils/when"
import { parseDuration } from "../../_utils/format"
import { RegionPanel } from "../../_components/RegionPanel"
import { useTwitchStatus } from "../../_components/shell/status"
import {
  Avatar,
  BlockSkeleton,
  BoffBadge,
  Button,
  ClipTile,
  FollowButton,
  LiveTag,
  NextStreamPanel,
  Panel,
  StatePanel,
  StatusTag,
  TextLink,
  Label,
  RowsSkeleton,
  VodTable,
  ReadoutGrid,
  type Readout,
} from "../../_components/ui"

/**
 * Twitch-Channel, phase 1 (S-42, D-34): the banner (offline: last broadcast and
 * 'Ver el último directo'; live: 'Entrar al directo'), the identity row, the
 * Seguidores, Horario habitual and Idioma tiles and 'Directos anteriores'. The
 * schedule panel and tile exist only when Twitch sends a plan (D-45); BOFF and
 * the square head only for a channel the server linked to a player (D-42). 'Ver
 * sus clips' and 'Clips destacados' (S-91) exist when the channel has clips.
 */
export function UserView({ username }: { username: string }) {
  const t = useTranslations("mewtwitch.channel")
  const ts = useTranslations("mewtwitch.states")
  const locale = useLocale()
  const { number, timeAgoLong, intlLocale } = useFormat()
  const online = useOnline()
  const user = useUserByLogin(username)
  const stream = useStreamByLogin(username)
  const u = user.data ?? undefined
  const channel = useChannelInfo(u?.id ?? "")
  const followers = useFollowerTotal(u?.id ?? "")
  const videos = useUserVideos(u?.id ?? "")
  const creators = useServerCreators()
  // A failed schedule hides its panel and tile and nothing else: the page does not depend on it.
  const schedule = useSchedule(u?.id)
  // The featured block depends on nothing else: a failure or an empty answer simply leaves it out.
  const clipsQuery = useChannelClips(u?.id)

  const userState = toRegionState(user, user.status === "success" && !user.data, online)
  const streamState = toRegionState(stream, false, online)
  const live = stream.data ?? null
  const name = u?.display_name || username
  const vods = videos.data?.items ?? []
  const vodState = toRegionState(videos, vods.length === 0, online)
  const featured = topFeatured(clipsQuery.data ?? [])

  useTwitchStatus(
    userState.kind !== "ready" || streamState.kind !== "ready" ? null : live ? t("statusLive", { name }) : t("statusOffline", { name }),
  )

  const failed = userState.kind === "error" || userState.kind === "offline" ? userState : streamState.kind === "error" || streamState.kind === "offline" ? streamState : null
  if (failed) {
    return (
      <div className="mx-auto w-full max-w-mtw-page px-mtw-gutter pb-16 pt-7">
        <RegionPanel state={failed} />
      </div>
    )
  }
  if (userState.kind === "loading" || streamState.kind === "loading") {
    return (
      <div className="mx-auto w-full max-w-mtw-page px-mtw-gutter pb-16 pt-7">
        <BlockSkeleton label={ts("loadingChannel")} />
      </div>
    )
  }
  if (userState.kind === "empty" || !u) {
    return (
      <div className="mx-auto w-full max-w-mtw-page px-mtw-gutter pb-16 pt-7">
        <StatePanel
          kind="unavailable"
          title={t("notFoundTitle")}
          body={t("notFoundBody")}
          actions={
            <Button variant="primary" href={MEWTWITCH_BASE}>
              {t("backHome")}
            </Button>
          }
        />
      </div>
    )
  }

  const last = vods[0]
  const lastLength = last
    ? (() => {
        const { h, m } = parseDuration(last.duration)
        return h > 0 ? t("durationHm", { h, m }) : t("durationM", { m: Math.max(1, m) })
      })()
    : ""
  const followerCount = followers.data
  const language = languageName(live?.language ?? channel.data?.broadcaster_language, locale)
  const ofServer = isLinkedLogin(creators.data, u.login)
  const segments = schedule.data ?? []
  const upcoming = nextSegment(segments)
  const slot = usualSlot(segments)
  const tiles: Readout[] = [
    ...(typeof followerCount === "number"
      ? [{ label: t("followers"), value: number(followerCount), kind: "number" as const }]
      : []),
    ...(slot
      ? [
          {
            label: t("usualSchedule"),
            value: t("usualTile", { days: formatDays(slot.days, intlLocale, "short"), time: slot.time }),
            kind: "text" as const,
          },
        ]
      : []),
    ...(language ? [{ label: t("language"), value: language, kind: "text" as const }] : []),
  ]

  return (
    <div className="mx-auto w-full max-w-mtw-page box-border flex flex-col gap-5 px-mtw-gutter pb-16 pt-7">
      <div className="flex flex-wrap items-stretch gap-5">
      <Panel tone={live ? "live" : "pending"} className="relative flex min-h-[260px] min-w-0 flex-[2_1_480px] flex-col justify-end gap-2.5 p-6">
        <div className="absolute left-3 top-3">
          {live ? <LiveTag>{t("tagLive")}</LiveTag> : <StatusTag>{t("tagOffline")}</StatusTag>}
        </div>
        {live ? (
          <>
            <Label tone="soft">{t("viewing", { count: live.viewer_count, display: number(live.viewer_count) })}</Label>
            <h1 className="m-0 max-w-[560px] font-mtw-display text-mtw-h1 text-mtw-ink [text-wrap:balance]">{live.title}</h1>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <Button variant="primary" href={`${MEWTWITCH_BASE}/stream/${u.login}`}>
                {t("enterLive")}
              </Button>
              <Button variant="outline" href={clipsHref("channel", { login: u.login })}>
                {t("viewClips")}
              </Button>
            </div>
          </>
        ) : last ? (
          <>
            <Label tone="soft">{t("lastLive", { when: timeAgoLong(last.created_at), length: lastLength })}</Label>
            <h1 className="m-0 max-w-[560px] font-mtw-display text-mtw-h1 text-mtw-ink [text-wrap:balance]">{last.title}</h1>
            <div className="mt-1.5 flex flex-wrap gap-2">
              <Button variant="primary" href={`${MEWTWITCH_BASE}/video/${last.id}`}>
                {t("watchLast")}
              </Button>
              <Button variant="outline" href={clipsHref("channel", { login: u.login })}>
                {t("viewClips")}
              </Button>
            </div>
          </>
        ) : (
          <h1 className="m-0 max-w-[560px] font-mtw-display text-mtw-h1 text-mtw-ink [text-wrap:balance]">{name}</h1>
        )}
      </Panel>
      {upcoming && (
        <NextStreamPanel
          className="min-w-0 flex-[1_1_280px]"
          label={t("nextStream")}
          when={formatWhen(upcoming.start_time, intlLocale)}
          title={upcoming.title || upcoming.category?.name || t("nextStreamUntitled")}
          usualSlot={
            slot ? t("usualSentence", { days: formatDays(slot.days, intlLocale, "long"), time: slot.time }) : undefined
          }
        />
      )}
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <Avatar kind={ofServer ? "player" : "external"} size={56} src={u.profile_image_url} name={name} decorative />
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-1">
          <p className="m-0 flex items-center gap-2 text-mtw-h3 font-mtw text-mtw-ink">
            {name}
            {ofServer && <BoffBadge />}
          </p>
          {u.description && <p className="m-0 max-w-[680px] text-mtw-meta text-mtw-ink-2">{u.description}</p>}
        </div>
        <FollowButton channelId={u.id} />
      </div>

      {tiles.length > 0 && <ReadoutGrid items={tiles} />}

      <section className="flex flex-col gap-3">
        <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">{t("pastStreams")}</h2>
        {vodState.kind === "loading" && <RowsSkeleton label={ts("loadingVideos")} caption={t("loadingVideos")} count={4} />}
        {(vodState.kind === "error" || vodState.kind === "offline") && <RegionPanel state={vodState} />}
        {vodState.kind === "empty" && <p className="m-0 text-mtw-body text-mtw-ink-3">{t("pastEmpty")}</p>}
        {vodState.kind === "ready" && <VodTable videos={vods} label={t("pastStreams")} />}
      </section>

      {featured.length > 0 && (
        <section aria-labelledby="mtw-featured-clips" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <h2 id="mtw-featured-clips" className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">
              {t("featuredClips")}
            </h2>
            <TextLink href={clipsHref("channel", { login: u.login, clip: featured[0].id })}>{t("viewInPlayer")}</TextLink>
          </div>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(200px,100%),1fr))]">
            {featured.map((c) => (
              <ClipTile
                key={c.id}
                clip={c}
                href={clipsHref("channel", { login: u.login, clip: c.id })}
                sub={t("clipViews", { count: c.view_count, display: number(c.view_count) })}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
