"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { RegionPanel } from "../../_components/RegionPanel"
import { Avatar, Button, ServerTag, Skeleton, StatePanel, cx } from "../../_components/ui"
import { useSavedState, useServerChannelIds, useServerRails, useToggleSaved } from "../../_hooks/queries"
import { useServerKind } from "../../_hooks/useServerKind"
import { useChannel, usePlaylist, usePlaylistQueue, useUploads, useVideo } from "../../_hooks/useYoutube"
import { useVideoFormat } from "../../_hooks/useVideoFormat"
import { parseChapters } from "../../_utils/chapters"
import { MEWTUBE_BASE, channelAvatarOf, thumbOf, videoIdOf } from "../../_utils/youtube"
import { Chapters } from "./Chapters"
import { Comments } from "./Comments"
import { Description } from "./Description"
import { NativePlayer, type NativePlayerHandle } from "./NativePlayer"
import { MoreFromServer, UpNext } from "./UpNext"
import { WatchActions } from "./WatchActions"

const LIST_ID = /^[A-Za-z0-9_-]{10,64}$/

/**
 * Tube-Watch, phase 1: the player, title, channel, chapters, description,
 * YouTube comments and the queue. There is no subscribe, like, save, share or
 * autoplay: nothing backs them yet. An unavailable video uses the state box.
 */
export function Watch({ id }: { id: string }) {
  const t = useTranslations("mewtube.watch")
  const tServer = useTranslations("mewtube.server")
  const ts = useTranslations("mewtube.states")
  const f = useVideoFormat()
  const online = useOnline()
  const playerRef = useRef<NativePlayerHandle>(null)
  const rawList = useSearchParams().get("list")
  const listId = rawList && LIST_ID.test(rawList) ? rawList : undefined

  const [cinema, setCinema] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const onTime = useCallback((s: number) => setSeconds(s), [])

  // With ?list= one playlist call carries the current video and the queue together; the single-video call is the fallback.
  const queue = usePlaylistQueue(listId, id)
  const needSolo = !listId || queue.isError || (queue.isSuccess && queue.data.current === null)
  const solo = useVideo(id, needSolo)
  const video = (listId ? queue.data?.current : undefined) ?? solo.data ?? null
  const channel = useChannel(video?.snippet.channelId ?? "")
  const uploadsId = channel.data?.contentDetails?.relatedPlaylists?.uploads
  const uploads = useUploads(listId ? undefined : uploadsId)
  const playlist = usePlaylist(listId)
  const rails = useServerRails()
  const serverChannels = useServerChannelIds()
  const kindLabel = useServerKind()
  const serverVideo = useMemo(
    () =>
      [...(rails.data?.replays ?? []), ...(rails.data?.guides ?? []), ...(rails.data?.creators ?? [])].find(
        (v) => v.videoId === id,
      ),
    [rails.data, id],
  )

  // The visit itself is recorded by the player's progress saver (account history) or the device history.
  const deviceSnapshot = useMemo<Record<string, unknown> | undefined>(() => (video ? { ...video } : undefined), [video])

  // A video that is gone leaves Ver más tarde on its own, and the box says so (Tube-States, F3).
  const unavailable = !video && solo.data === null
  const saved = useSavedState(id)
  const toggleLater = useToggleSaved("later")
  const [removedLater, setRemovedLater] = useState(false)
  const removeLater = toggleLater.mutate
  const wasLater = unavailable && saved.data?.later === true
  useEffect(() => {
    if (!wasLater) return
    setRemovedLater(true)
    removeLater({ videoId: id, on: false })
  }, [wasLater, id, removeLater])

  const chapters = useMemo(() => parseChapters(video?.snippet.description), [video])
  const currentChapter = useMemo(() => {
    let index = -1
    chapters.forEach((c, i) => {
      if (c.seconds <= seconds) index = i
    })
    return index
  }, [chapters, seconds])

  // Queue contents and its state, for the aside.
  const queueVideos = useMemo(() => {
    if (listId) return queue.data?.queue ?? []
    const all = uploads.data?.pages.flatMap((p) => p.items) ?? []
    return all.filter((v) => videoIdOf(v) !== id).slice(0, 12)
  }, [listId, queue.data, uploads.data, id])
  const queueState = listId
    ? toRegionState(queue, queueVideos.length === 0, online)
    : uploadsId
      ? toRegionState(uploads, queueVideos.length === 0, online)
      : channel.isError
        ? toRegionState(channel, true, online)
        : ({
            kind: channel.isPending && !!video ? "loading" : "empty",
          } as const)

  if (!video) {
    const state = toRegionState(solo, solo.data === null, online)
    return (
      <div className="mx-auto box-border max-w-mtb-page px-mtb-gutter pb-[72px] pt-7">
        {state.kind === "loading" && (
          <div role="status" aria-busy="true" aria-label={ts("loadingVideo")} className="flex flex-col gap-6">
            <Skeleton className="mx-auto aspect-video w-full max-w-3xl rounded-mtb-2xl" />
            <Skeleton className="h-7 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        )}
        {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
        {state.kind === "empty" && (
          <StatePanel
            kind="unavailable"
            title={ts("unavailableTitle")}
            body={
              removedLater ? (
                <>
                  {ts("unavailableBody")}
                  <span className="mt-1.5 block">{ts("unavailableRemoved")}</span>
                </>
              ) : (
                ts("unavailableBody")
              )
            }
            actions={
              <Button variant="accent" href={MEWTUBE_BASE}>
                {ts("backHome")}
              </Button>
            }
          />
        )}
      </div>
    )
  }

  const channelHref = `${MEWTUBE_BASE}/channel/${video.snippet.channelId}`
  const heading = listId ? (playlist.data?.snippet.title ?? "") : t("moreFrom", { channel: video.snippet.channelTitle })
  const isServerChannel = serverChannels.data?.has(video.snippet.channelId) ?? false
  const subscribers = channel.data?.statistics.hiddenSubscriberCount
    ? ""
    : f.count("subscribers", channel.data?.statistics.subscriberCount)
  const index = queueVideos.findIndex((v) => videoIdOf(v) === id) + 1
  const position = listId
    ? {
        index,
        total: playlist.data?.contentDetails?.itemCount ?? queueVideos.length,
      }
    : undefined

  return (
    <div className="mx-auto box-border flex max-w-mtb-page flex-wrap items-start gap-8 px-mtb-gutter pb-[72px] pt-7 mtb-short:pt-3">
      <main
        className={cx("flex min-w-0 flex-col gap-6 mtb-short:gap-2", cinema ? "flex-[1_1_100%]" : "flex-[999_1_640px]")}
      >
        <NativePlayer
          ref={playerRef}
          videoId={id}
          title={video.snippet.title}
          poster={thumbOf(video, true)}
          channel={video.snippet.channelTitle}
          chapters={chapters}
          cinema={cinema}
          onCinema={() => setCinema((c) => !c)}
          onTime={onTime}
          deviceSnapshot={deviceSnapshot}
        />

        <div className="flex flex-col gap-2 mtb-short:gap-1">
          <h1 className="m-0 font-mtb-display text-mtb-title text-mtb-ink [text-wrap:balance] mtb-short:text-mtb-h3">
            {video.snippet.title}
          </h1>
          {(f.meta(video) || serverVideo) && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-mtb-meta text-mtb-ink-3">
              {f.meta(video) && <span>{f.meta(video)}</span>}
              {serverVideo && <ServerTag label={kindLabel(serverVideo.kind)} />}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Link href={channelHref} className="group flex min-w-0 flex-[1_1_240px] items-center gap-3">
            <Avatar
              kind="external"
              size={48}
              src={channel.data ? channelAvatarOf(channel.data) : undefined}
              name={video.snippet.channelTitle}
              decorative
              className="mtb-short:h-10 mtb-short:w-10"
            />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-mtb-display text-mtb-h4 text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
                {video.snippet.channelTitle}
              </span>
              {isServerChannel && (
                <span className="text-mtb-meta text-mtb-ink-3">
                  <ServerTag label={tServer("channel")} />
                  {subscribers && ` · ${subscribers}`}
                </span>
              )}
            </span>
          </Link>
          <WatchActions videoId={id} channelId={video.snippet.channelId} />
        </div>

        <Chapters chapters={chapters} currentIndex={currentChapter} onSeek={(s) => playerRef.current?.seek(s)} />
        <Description text={video.snippet.description} />
        <Comments videoId={id} />
      </main>

      <aside className={cx("flex min-w-0 flex-col gap-5", cinema ? "flex-[1_1_100%]" : "flex-[1_1_360px]")}>
        <UpNext
          currentId={id}
          listId={listId}
          heading={heading}
          position={position}
          videos={queueVideos}
          state={queueState}
        />
        <MoreFromServer currentId={id} />
      </aside>
    </div>
  )
}
