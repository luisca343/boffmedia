"use client"

import { useEffect, useMemo, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { intlLocale } from "@boffmedia/ui/locale"
import { useApiError } from "@/hooks/useApiError"
import { clearDevice, readDevice, removeDevice } from "@/components/smartrotom/behavior/media/deviceHistory"
import {
  useClearHistory,
  useHistory,
  useMediaSettings,
  useRemoveHistoryItem,
  useUpdateMediaSettings,
} from "@/components/smartrotom/behavior/media/libraryQueries"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { showToast } from "@/components/smartrotom/behavior/media/undoToastBus"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { RegionPanel } from "../../_components/RegionPanel"
import { Button, ConfirmDialog, SectionHeader, StatePanel } from "../../_components/ui"
import { useLibraryVideos } from "../../_hooks/useLibraryVideos"
import { groupByDay, type DayGroup } from "../../_utils/dayGroups"
import { watchedKind, watchedPercent } from "../../_utils/progress"
import { MEWTUBE_BASE, formatDuration, thumbOf } from "../../_utils/youtube"
import { LibraryRow, LibraryRowSkeleton } from "./LibraryRow"

const PREVIEW = 5

interface Entry {
  id: string
  /** Epoch ms. */
  at: number
  /** Whole percent watched; null on this device (it keeps no positions). */
  percent: number | null
}

/**
 * Historial of the Biblioteca. A player reads the account history: grouped by
 * day, with a Quitar per row, "Pausar historial" / "Reanudar historial" (a
 * setting) and "Borrar todo" behind a confirmation; while it is paused the
 * section says so (B-43). Anyone else reads this device's history, labelled
 * "Solo en este dispositivo". `preview` is the Resumen column.
 */
export function HistorySection({ preview }: { preview?: boolean }) {
  const t = useTranslations("mewtube.library")
  const locale = useLocale()
  const errorText = useApiError()
  const online = useOnline()
  const identity = useMediaIdentity()
  const isPlayer = identity.kind === "player"

  const history = useHistory("youtube")
  const settings = useMediaSettings()
  const updateSettings = useUpdateMediaSettings()
  const removeItem = useRemoveHistoryItem()
  const clearAccount = useClearHistory("youtube")

  const [device, setDevice] = useState<Entry[] | null>(null)
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (isPlayer) return
    setDevice(readDevice("youtube").map((e) => ({ id: e.itemId, at: e.watchedAt, percent: null })))
  }, [isPlayer])

  const accountEntries = useMemo<Entry[]>(
    () =>
      (history.data?.pages ?? []).flatMap((p) =>
        p.items
          .filter((e) => (e.itemKind as string) === "video")
          .map((e) => ({ id: e.itemId, at: Date.parse(e.watchedAt), percent: watchedPercent(e) })),
      ),
    [history.data],
  )
  const all = isPlayer ? accountEntries : (device ?? [])
  const entries = preview ? all.slice(0, PREVIEW) : all
  const videos = useLibraryVideos(entries.map((e) => e.id))

  const paused = settings.data?.historyPaused ?? history.data?.pages[0]?.paused ?? false
  const state = isPlayer ? toRegionState(history, all.length === 0, online) : device === null ? { kind: "loading" as const } : all.length === 0 ? { kind: "empty" as const } : { kind: "ready" as const }

  const fail = (error: unknown, fallback: string) => showToast({ message: errorText(error, fallback) })
  const remove = (id: string) => {
    if (isPlayer) removeItem.mutate({ provider: "youtube", itemKind: "video", itemId: id }, { onError: (e) => fail(e, t("removeError")) })
    else {
      removeDevice("youtube", id)
      setDevice((list) => (list ?? []).filter((e) => e.id !== id))
    }
  }
  const clear = () => {
    if (isPlayer) {
      clearAccount.mutate(undefined, { onSuccess: () => setConfirming(false), onError: (e) => fail(e, t("clearError")) })
    } else {
      clearDevice("youtube")
      setDevice([])
      setConfirming(false)
    }
  }

  const dayLabel = (g: DayGroup<Entry>) =>
    g.key === "today"
      ? t("historyToday")
      : g.key === "yesterday"
        ? t("historyYesterday")
        : new Intl.DateTimeFormat(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" }).format(g.start)

  const row = (e: Entry) => {
    const v = videos.get(e.id)
    if (!v && videos.pending(e.id)) return <LibraryRowSkeleton key={e.id} />
    const kind = watchedKind(e.percent)
    const seen = kind === "partial" ? t("seenAt", { percent: e.percent ?? 0 }) : kind === "full" ? t("seenFull") : ""
    return v ? (
      <LibraryRow
        key={e.id}
        href={`${MEWTUBE_BASE}/video/${e.id}`}
        thumb={thumbOf(v)}
        title={v.snippet.title}
        meta={[v.snippet.channelTitle, formatDuration(v.contentDetails?.duration), seen].filter(Boolean).join(" · ")}
        progress={e.percent !== null && kind !== "none" ? e.percent : undefined}
        removeLabel={t("historyRemove")}
        onRemove={() => remove(e.id)}
      />
    ) : (
      <LibraryRow key={e.id} title={t("videoUnavailable")} removeLabel={t("historyRemove")} onRemove={() => remove(e.id)} />
    )
  }

  const controls = !preview && (
    <div className="flex flex-wrap items-center gap-2">
      {isPlayer && (
        <Button
          variant="quiet"
          aria-pressed={paused}
          disabled={updateSettings.isPending || settings.isPending}
          onClick={() => updateSettings.mutate({ historyPaused: !paused }, { onError: (e) => fail(e, t("settingsError")) })}
        >
          {paused ? t("historyResume") : t("historyPause")}
        </Button>
      )}
      {all.length > 0 && (
        <Button variant="quiet" onClick={() => setConfirming(true)}>
          {t("historyClear")}
        </Button>
      )}
    </div>
  )

  return (
    <section aria-label={t("tabHistory")} className="flex flex-col gap-1">
      <SectionHeader
        title={t("tabHistory")}
        linkLabel={preview && all.length > 0 ? t("seeAll") : undefined}
        linkHref={`${MEWTUBE_BASE}/library?tab=history`}
      >
        {controls}
      </SectionHeader>
      {!isPlayer && <p className="m-0 pt-1 text-mtb-meta text-mtb-ink-3">{t("historyDeviceOnly")}</p>}
      {isPlayer && paused && (
        <p role="status" className="m-0 pt-2 text-mtb-meta text-mtb-ink-2">
          {t("historyPausedNote")}
        </p>
      )}
      {state.kind === "loading" && (
        <div role="status" aria-busy="true" aria-label={t("loadingHistory")} className="flex flex-col pt-3">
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
          <p className="m-0 pt-3 text-mtb-body text-mtb-ink-2">{t("historyEmptyBody")}</p>
        ) : (
          <div className="pt-3">
            <StatePanel
              kind="empty"
              title={t("historyEmptyTitle")}
              body={t("historyEmptyBody")}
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
          {preview
            ? entries.map(row)
            : groupByDay(entries, (e) => e.at).map((g) => (
                <div key={g.key} className="flex flex-col">
                  <h3 className="m-0 flex h-9 items-center font-mtb text-mtb-meta font-semibold text-mtb-ink-3">
                    {dayLabel(g)}
                  </h3>
                  {g.items.map(row)}
                </div>
              ))}
          {!preview && isPlayer && history.isFetchNextPageError && (
            <p role="alert" className="m-0 pt-3 text-mtb-meta text-mtb-bad">
              {t("loadMoreError")}
            </p>
          )}
          {!preview && isPlayer && history.hasNextPage && (
            <Button
              variant="quiet"
              className="mt-4 self-center"
              disabled={history.isFetchingNextPage}
              aria-busy={history.isFetchingNextPage}
              onClick={() => void history.fetchNextPage()}
            >
              {t("loadMore")}
            </Button>
          )}
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        title={t("clearTitle")}
        message={isPlayer ? t("clearMessageAccount") : t("clearMessageDevice")}
        cancelLabel={t("clearCancel")}
        confirmLabel={t("historyClear")}
        pending={clearAccount.isPending}
        onConfirm={clear}
        onCancel={() => setConfirming(false)}
      />
    </section>
  )
}
