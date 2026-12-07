"use client"

import { useTranslations } from "next-intl"
import { useApiError } from "@/hooks/useApiError"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { showToast } from "@/components/smartrotom/behavior/media/undoToastBus"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { RegionPanel } from "../../_components/RegionPanel"
import { Button, SectionHeader, SignInPrompt, StatePanel } from "../../_components/ui"
import { useSaved, useToggleSaved, type SavedKind } from "../../_hooks/queries"
import { useLibraryVideos } from "../../_hooks/useLibraryVideos"
import { MEWTUBE_BASE, formatDuration, thumbOf } from "../../_utils/youtube"
import { LibraryRow, LibraryRowSkeleton } from "./LibraryRow"

const PREVIEW = 4

/**
 * Ver más tarde and Me gusta of the Biblioteca. A player sees the list (newest
 * first, "Cargar más", a remove button per row); anyone else sees the sign-in
 * prompt, since both lists live on the player. `preview` is the Resumen column:
 * the first few rows and a link to the whole tab.
 */
export function SavedSection({ kind, preview }: { kind: SavedKind; preview?: boolean }) {
  const t = useTranslations("mewtube.library")
  const errorText = useApiError()
  const online = useOnline()
  const identity = useMediaIdentity()
  const saved = useSaved(kind)
  const toggle = useToggleSaved(kind)

  const title = t(kind === "later" ? "later" : "liked")
  const all = saved.data?.pages.flatMap((p) => p.items) ?? []
  const items = preview ? all.slice(0, PREVIEW) : all
  const videos = useLibraryVideos(items.map((i) => i.videoId))
  const heading = (
    <SectionHeader
      title={title}
      linkLabel={preview && identity.kind === "player" && all.length > 0 ? t("seeAll") : undefined}
      linkHref={`${MEWTUBE_BASE}/library?tab=${kind}`}
    />
  )

  if (identity.kind !== "player") {
    return (
      <section aria-label={title} className="flex flex-col gap-4">
        {heading}
        <SignInPrompt kind={identity.kind} compact />
      </section>
    )
  }

  const state = toRegionState(saved, all.length === 0, online)
  const remove = (videoId: string) =>
    toggle.mutate({ videoId, on: false }, { onError: (error) => showToast({ message: errorText(error, t("removeError")) }) })

  return (
    <section aria-label={title} className="flex flex-col gap-1">
      {heading}
      {state.kind === "loading" && (
        <div role="status" aria-busy="true" aria-label={t("loadingSaved")} className="flex flex-col pt-3">
          {[0, 1, 2].map((i) => (
            <LibraryRowSkeleton key={i} />
          ))}
        </div>
      )}
      {(state.kind === "error" || state.kind === "offline") && (
        <div className="pt-3">
          <RegionPanel state={state} />
        </div>
      )}
      {state.kind === "empty" &&
        (preview ? (
          <p className="m-0 pt-3 text-mtb-body text-mtb-ink-2">{t(kind === "later" ? "laterEmptyBody" : "likedEmptyBody")}</p>
        ) : (
          <div className="pt-3">
            <StatePanel
              kind="empty"
              title={t(kind === "later" ? "laterEmptyTitle" : "likedEmptyTitle")}
              body={t(kind === "later" ? "laterEmptyBody" : "likedEmptyBody")}
              actions={
                <Button variant="accent" href={MEWTUBE_BASE}>
                  {t("goHome")}
                </Button>
              }
            />
          </div>
        ))}
      {state.kind === "ready" && (
        <div className="flex flex-col pt-3">
          {videos.failed && <RegionPanel state={videos.failed} className="mb-3" />}
          {items.map((item) => {
            const v = videos.get(item.videoId)
            if (!v && videos.pending(item.videoId)) return <LibraryRowSkeleton key={item.videoId} />
            const removeLabel = t(kind === "later" ? "removeLater" : "removeLiked")
            return v ? (
              <LibraryRow
                key={item.videoId}
                href={`${MEWTUBE_BASE}/video/${item.videoId}`}
                thumb={thumbOf(v)}
                title={v.snippet.title}
                meta={[v.snippet.channelTitle, formatDuration(v.contentDetails?.duration)].filter(Boolean).join(" · ")}
                removeLabel={removeLabel}
                onRemove={() => remove(item.videoId)}
              />
            ) : (
              <LibraryRow
                key={item.videoId}
                title={t("videoUnavailable")}
                removeLabel={removeLabel}
                onRemove={() => remove(item.videoId)}
              />
            )
          })}
          {!preview && saved.isFetchNextPageError && (
            <p role="alert" className="m-0 pt-3 text-mtb-meta text-mtb-bad">
              {t("loadMoreError")}
            </p>
          )}
          {!preview && saved.hasNextPage && (
            <Button
              variant="quiet"
              className="mt-4 self-center"
              disabled={saved.isFetchingNextPage}
              aria-busy={saved.isFetchingNextPage}
              onClick={() => void saved.fetchNextPage()}
            >
              {t("loadMore")}
            </Button>
          )}
        </div>
      )}
    </section>
  )
}
