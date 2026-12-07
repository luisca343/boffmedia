"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useFollows } from "@/components/smartrotom/behavior/media/libraryQueries"
import { toRegionState, type RegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useInGameFallback } from "@/components/smartrotom/behavior/media/useInGameFallback"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useChannelClips, useClipsFeedQuery } from "../../_hooks/useClips"
import { useServerCreators, useWall } from "../../_hooks/queries"
import { useStreamsByUserIds, useUserByLogin, useUsersByIds } from "../../_hooks/useTwitch"
import {
  CHIP_TABS,
  channelCap,
  clipsHref,
  orderFollowedChannels,
  orderServerChannels,
  resolveIndex,
  stepIndex,
  type ClipsTab,
} from "../../_utils/clipsPlan"
import { formatSeconds } from "../../_utils/format"
import { MEWTWITCH_BASE, twitchThumb } from "../../_utils/twitch"
import type { TwitchClip, TwitchUser } from "../../types"
import { RegionPanel } from "../../_components/RegionPanel"
import { useTwitchPlayerHost } from "../../_components/player/TwitchPlayerProvider"
import { useTwitchStatus } from "../../_components/shell/status"
import { Avatar, BlockSkeleton, Button, Chip, ClipTile, I, SignInPrompt, StatePanel, cx } from "../../_components/ui"

/** Clips shown under the player as "A continuación". */
const UP_NEXT = 8

interface ClipsSource {
  state: RegionState
  clips: TwitchClip[]
  liveIds: ReadonlySet<string>
  people: ReadonlyMap<string, TwitchUser>
  /** The channel tab's channel, once looked up. */
  channel: TwitchUser | undefined
}

/**
 * Everything one tab needs, with every hook called every time and `enabled`
 * deciding what really runs. Helix cost per tab is planned in `clipsPlan`
 * (13 calls at most): server = 12 clips + users, following = streams + 11
 * clips + users, popular = games/top + 3 clips + users + streams, channel =
 * users + clips + streams. Who is live on the server tab comes from the wall.
 */
function useClipsSource(tab: ClipsTab, login: string): ClipsSource {
  const online = useOnline()
  const creators = useServerCreators()
  const wall = useWall(tab === "server")
  const follows = useFollows("twitch")
  const followIds = useMemo(() => (follows.data ?? []).map((f) => f.channelId), [follows.data])
  const followStreams = useStreamsByUserIds(tab === "following" ? followIds : [])
  const channelUser = useUserByLogin(tab === "channel" ? login : "")
  const channelFeed = useChannelClips(tab === "channel" ? channelUser.data?.id : undefined)

  const serverIds = useMemo(
    () =>
      orderServerChannels(
        creators.data ?? [],
        (wall.data?.live ?? []).map((s) => s.twitchUserId),
        channelCap("server"),
      ),
    [creators.data, wall.data],
  )
  const followedIds = useMemo(
    () =>
      orderFollowedChannels(
        followIds,
        new Map((followStreams.data ?? []).map((s) => [s.user_id, s.viewer_count])),
        channelCap("following"),
      ),
    [followIds, followStreams.data],
  )

  const ready =
    tab === "server"
      ? creators.isSuccess && serverIds.length > 0 && wall.status !== "pending"
      : tab === "following"
        ? follows.isSuccess && followIds.length > 0 && followStreams.status !== "pending"
        : tab === "popular"
  const feed = useClipsFeedQuery(
    tab === "following" ? "following" : tab === "popular" ? "popular" : "server",
    tab === "server" ? serverIds : tab === "following" ? followedIds : [],
    ready,
  )
  const active = tab === "channel" ? channelFeed : feed
  const clips = useMemo(() => active.data ?? [], [active.data])

  const broadcasterIds = useMemo(() => Array.from(new Set(clips.map((c) => c.broadcaster_id))), [clips])
  const liveCheck = useStreamsByUserIds(tab === "popular" || tab === "channel" ? broadcasterIds : [])
  const users = useUsersByIds(tab === "channel" ? [] : broadcasterIds)

  const gate: RegionState =
    tab === "server"
      ? toRegionState(creators, (creators.data?.length ?? 0) === 0, online)
      : tab === "following"
        ? toRegionState(follows, followIds.length === 0, online)
        : tab === "channel"
          ? toRegionState(channelUser, channelUser.status === "success" && !channelUser.data, online)
          : { kind: "ready" }
  const state = gate.kind !== "ready" ? gate : toRegionState(active, clips.length === 0, online)

  const liveIds = useMemo<ReadonlySet<string>>(() => {
    if (tab === "server") return new Set((wall.data?.live ?? []).map((s) => s.twitchUserId))
    if (tab === "following") return new Set((followStreams.data ?? []).map((s) => s.user_id))
    return new Set((liveCheck.data ?? []).map((s) => s.user_id))
  }, [tab, wall.data, followStreams.data, liveCheck.data])

  const channel = channelUser.data ?? undefined
  const people = useMemo(() => {
    const list = tab === "channel" ? (channel ? [channel] : []) : (users.data ?? [])
    return new Map(list.map((u) => [u.id, u]))
  }, [tab, channel, users.data])

  return { state, clips, liveIds, people, channel }
}

const ACTION =
  "flex w-16 flex-col items-center justify-center gap-[5px] rounded-mtw border font-mtw-mono text-mtw-num font-medium transition-colors mtw-short:h-12 mtw-short:gap-0.5"
const ACTION_OFF = "border-mtw-line-2 bg-mtw-surface text-mtw-ink hover:text-mtw-pick-soft"
const DISABLED = "cursor-not-allowed opacity-mtw-disabled"

/** The clip embed in its 1 px frame, with the clip's length ("CLIP · 0:28"; the embed exposes no position). */
function ClipEmbed({ clip, autoplay }: { clip: TwitchClip; autoplay: boolean }) {
  const t = useTranslations("mewtwitch.clips")
  const ti = useTranslations("mewtwitch.ingame")
  const [host, setHost] = useState("")
  const [loaded, setLoaded] = useState(false)
  useEffect(() => setHost(window.location.hostname), [])
  const fallback = useInGameFallback(loaded, false)

  return (
    <div className="relative box-border aspect-video max-h-mtw-player w-mtw-clip overflow-hidden border border-mtw-line-2 bg-black">
      {fallback ? (
        <div className="absolute inset-0 flex items-center gap-4 overflow-y-auto p-4">
          <img
            src={twitchThumb(clip.thumbnail_url, 640, 360)}
            alt=""
            className="hidden aspect-video w-48 shrink-0 bg-mtw-select object-cover min-[640px]:block"
          />
          <div className="flex min-w-0 flex-col items-start gap-3">
            <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">{ti("title")}</h2>
            <p className="m-0 max-w-[520px] text-mtw-body text-mtw-ink-2">{clip.title}</p>
            <Button variant="primary" href={clip.url} external>
              {ti("open")}
            </Button>
          </div>
        </div>
      ) : (
        host && (
          <iframe
            key={clip.id}
            src={`https://clips.twitch.tv/embed?clip=${encodeURIComponent(clip.id)}&parent=${host}&autoplay=${autoplay}`}
            title={clip.title}
            allowFullScreen
            onLoad={() => setLoaded(true)}
            className="absolute inset-0 h-full w-full border-0"
          />
        )
      )}
      <span className="pointer-events-none absolute left-3 top-3 flex h-[22px] items-center bg-mtw-bg px-2 font-mtw-mono text-mtw-num font-semibold text-mtw-ink">
        {t("clipTag", { time: formatSeconds(clip.duration) })}
      </span>
    </div>
  )
}

/** Failures with the cause named: Twitch, or our own API (who the server's creators and your follows are). */
function ClipsError({ state }: { state: Extract<RegionState, { kind: "error" | "offline" }> }) {
  const t = useTranslations("mewtwitch.clips")
  const ts = useTranslations("mewtwitch.states")
  if (state.kind === "offline" || state.code === "not_configured") return <RegionPanel state={state} />
  const fromServer = state.source === "server"
  return (
    <StatePanel
      kind="error"
      code={`${ts("errorWord")} ${state.status || state.code}${state.endpoint ? ` · helix/${state.endpoint}` : ""}`}
      title={fromServer ? t("errorServerTitle") : t("errorTwitchTitle")}
      body={fromServer ? t("errorServerBody") : t("errorTwitchBody")}
      actions={
        <Button variant="primary" onClick={state.retry}>
          {t("retry")}
        </Button>
      }
    />
  )
}

export function ClipsFeedView({
  initialTab,
  login,
  initialClip,
}: {
  initialTab: ClipsTab
  login: string
  initialClip: string | undefined
}) {
  const t = useTranslations("mewtwitch.clips")
  const tc = useTranslations("mewtwitch.channel")
  const { number, timeAgoLong } = useFormat()
  const identity = useMediaIdentity()
  const { close: closeDock } = useTwitchPlayerHost()
  const [tab, setTab] = useState<ClipsTab>(initialTab)
  const [clipId, setClipId] = useState<string | undefined>(initialClip)
  // The embed autoplays once the viewer has moved to another clip by hand.
  const [moved, setMoved] = useState(false)
  const viewerRef = useRef<HTMLDivElement>(null)

  // A clip replaces a docked stream: one audio source (B-48).
  useEffect(() => {
    closeDock()
  }, [closeDock])

  const source = useClipsSource(tab, login)
  const { state, clips, liveIds, people, channel } = source
  const index = resolveIndex(clips, clipId)
  const current: TwitchClip | undefined = clips[index]
  const channelMode = tab === "channel"
  const needsPlayer = tab === "following" && identity.kind !== "player"

  const writeUrl = useCallback(
    (nextTab: ClipsTab, clip?: string) => {
      window.history.replaceState(window.history.state, "", clipsHref(nextTab, { login, clip }))
    },
    [login],
  )
  const selectTab = (next: ClipsTab) => {
    if (next === tab) return
    setTab(next)
    setClipId(undefined)
    setMoved(false)
    writeUrl(next)
  }
  const selectClip = (id: string, bringIntoView = false) => {
    setClipId(id)
    setMoved(true)
    writeUrl(tab, id)
    if (bringIntoView) viewerRef.current?.scrollIntoView({ block: "nearest" })
  }
  const step = (dir: -1 | 1) => {
    const to = stepIndex(index, clips.length, dir)
    if (to !== null) selectClip(clips[to].id)
  }
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault()
      step(e.key === "ArrowUp" ? -1 : 1)
    }
  }

  const ready = !needsPlayer && state.kind === "ready" && !!current
  useTwitchStatus(ready ? t("status", { n: index + 1, m: clips.length }) : null)

  const [copied, setCopied] = useState<"idle" | "done" | "failed">("idle")
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(
    () => () => {
      if (copyTimer.current) clearTimeout(copyTimer.current)
    },
    [],
  )
  const copy = async () => {
    if (!current) return
    let result: "done" | "failed" = "done"
    try {
      await navigator.clipboard.writeText(current.url)
    } catch {
      result = "failed"
    }
    setCopied(result)
    if (copyTimer.current) clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopied("idle"), 2500)
  }

  const person = current ? people.get(current.broadcaster_id) : undefined
  const channelLogin = person?.login
  const isLive = !!current && liveIds.has(current.broadcaster_id)
  const upNext = clips.slice(index + 1, index + 1 + UP_NEXT)
  const channelName = channel?.display_name || login

  const emptyBody = channelMode
    ? t("emptyChannel", { name: channelName })
    : tab === "following"
      ? t("emptyFollowing")
      : tab === "popular"
        ? t("emptyPopular")
        : t("emptyServer")

  return (
    <div className="box-border flex justify-center px-mtw-gutter pb-16 pt-6 mtw-short:pb-8 mtw-short:pt-4">
      <div className="flex min-w-0 flex-[0_1_880px] flex-col gap-3.5 mtw-short:gap-1.5">
        <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-2 mtw-short:min-h-9">
          <h1 className="m-0 flex-1 font-mtw-display text-mtw-h1 text-mtw-ink">
            {channelMode ? t("titleChannel", { name: channelName }) : t("title")}
          </h1>
          {!channelMode && (
            <div role="group" aria-label={t("sources")} className="flex flex-wrap gap-2">
              {CHIP_TABS.map((id) => (
                <Chip key={id} pressed={tab === id} onClick={() => selectTab(id)}>
                  {id === "server" ? t("tabServer") : id === "following" ? t("tabFollowing") : t("tabPopular")}
                </Chip>
              ))}
            </div>
          )}
        </div>

        {needsPlayer && <SignInPrompt kind={identity.kind} />}

        {!needsPlayer && state.kind === "loading" && <BlockSkeleton label={t("loading")} />}
        {!needsPlayer && (state.kind === "error" || state.kind === "offline") && <ClipsError state={state} />}
        {!needsPlayer && state.kind === "empty" && channelMode && !channel && (
          <StatePanel
            kind="unavailable"
            title={tc("notFoundTitle")}
            body={tc("notFoundBody")}
            actions={
              <Button variant="primary" href={MEWTWITCH_BASE}>
                {tc("backHome")}
              </Button>
            }
          />
        )}
        {!needsPlayer && state.kind === "empty" && !(channelMode && !channel) && (
          <StatePanel
            kind="empty"
            title={t("emptyTitle")}
            body={emptyBody}
            actions={
              <Button variant="outline" href={`${MEWTWITCH_BASE}/categories`}>
                {t("seeCategories")}
              </Button>
            }
          />
        )}

        {ready && current && (
          <>
            {/* The viewer: arrows change clip while focus is anywhere inside it. */}
            <div
              ref={viewerRef}
              role="region"
              aria-label={t("viewer")}
              aria-describedby="mtw-clips-keys"
              // Focusable itself, so ArrowUp/ArrowDown work right after tabbing in (as MewTube Cortos).
              tabIndex={0}
              onKeyDown={onKeyDown}
              className="flex flex-col gap-3.5 mtw-short:gap-1.5"
            >
              <span id="mtw-clips-keys" className="sr-only">
                {t("keysHint")}
              </span>
              <div role="img" aria-label={t("progress", { n: index + 1, m: clips.length })} className="flex gap-1">
                {clips.map((c, i) => (
                  <span key={c.id} className={cx("h-1 flex-1", i <= index ? "bg-mtw-pick" : "bg-mtw-select")} />
                ))}
              </div>
              <div className="flex items-stretch justify-center gap-4">
                <ClipEmbed clip={current} autoplay={moved} />
                <div className="flex w-16 shrink-0 flex-col gap-2 mtw-short:gap-1">
                  <button type="button" onClick={() => void copy()} className={cx(ACTION, ACTION_OFF, "h-[60px]")}>
                    <I.link size={20} />
                    {copied === "done" ? t("copied") : t("copy")}
                  </button>
                  <span className="flex-1" />
                  <button
                    type="button"
                    aria-label={t("prev")}
                    disabled={index === 0}
                    onClick={() => step(-1)}
                    className={cx(ACTION, ACTION_OFF, "h-11", index === 0 && DISABLED)}
                  >
                    <I.chevronUp size={20} />
                  </button>
                  <button
                    type="button"
                    aria-label={t("next")}
                    disabled={index >= clips.length - 1}
                    onClick={() => step(1)}
                    className={cx(
                      ACTION,
                      "h-11 border-mtw-btn bg-mtw-btn text-white hover:shadow-mtw-btn-hover",
                      index >= clips.length - 1 && DISABLED,
                    )}
                  >
                    <I.chevronDown size={20} />
                  </button>
                </div>
              </div>
              <span role="status" className="sr-only">
                {copied === "done" ? t("copiedSr") : copied === "failed" ? t("copyFailed") : ""}
              </span>
              {copied === "failed" && (
                <p className="m-0 text-center text-mtw-meta text-mtw-warn-text">{t("copyFailed")}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <Avatar
                kind="external"
                size={40}
                src={person?.profile_image_url}
                name={current.broadcaster_name}
                decorative
              />
              <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1">
                <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink [text-wrap:balance]">
                  <Link
                    href={`${MEWTWITCH_BASE}/clip/${current.id}`}
                    className="transition-colors hover:text-mtw-pick-soft"
                  >
                    {current.title}
                  </Link>
                </h2>
                <p className="m-0 text-mtw-meta text-mtw-ink-2">
                  {channelLogin ? (
                    <Link
                      href={`${MEWTWITCH_BASE}/user/${channelLogin}`}
                      className="font-semibold text-mtw-ink transition-colors hover:text-mtw-pick-soft"
                    >
                      {current.broadcaster_name}
                    </Link>
                  ) : (
                    <span className="font-semibold text-mtw-ink">{current.broadcaster_name}</span>
                  )}
                  {[
                    current.creator_name ? t("clippedBy", { name: current.creator_name }) : "",
                    timeAgoLong(current.created_at),
                    t("views", {
                      count: current.view_count,
                      display: number(current.view_count),
                    }),
                  ]
                    .filter(Boolean)
                    .map((part) => ` · ${part}`)
                    .join("")}
                </p>
              </div>
              {isLive && channelLogin && (
                <>
                  <Button variant="outline" href={`${MEWTWITCH_BASE}/stream/${channelLogin}`}>
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-mtw-live" />
                    {t("liveNow")}
                  </Button>
                  <Button variant="outline" href={`${MEWTWITCH_BASE}/stream/${channelLogin}`}>
                    {t("watchLive")}
                  </Button>
                </>
              )}
            </div>

            {upNext.length > 0 && (
              <section aria-labelledby="mtw-clips-next" className="flex flex-col gap-2.5">
                <h2 id="mtw-clips-next" className="m-0 font-mtw text-mtw-label text-mtw-ink-3">
                  {t("upNext")}
                </h2>
                <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr))]">
                  {upNext.map((c) => (
                    <ClipTile
                      key={c.id}
                      clip={c}
                      href={clipsHref(tab, { login, clip: c.id })}
                      sub={
                        channelMode
                          ? t("views", {
                              count: c.view_count,
                              display: number(c.view_count),
                            })
                          : c.broadcaster_name
                      }
                      onClick={(e) => {
                        e.preventDefault()
                        selectClip(c.id, true)
                      }}
                    />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  )
}
