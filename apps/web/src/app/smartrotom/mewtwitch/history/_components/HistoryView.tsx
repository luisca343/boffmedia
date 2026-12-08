"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { useApiError } from "@/hooks/useApiError"
import { DEVICE_KEYS, clearDevice, parseTwitchEntry, type HistoryItemKind } from "@/components/smartrotom/behavior/media/deviceHistory"
import {
  useClearHistory,
  useHistory,
  useMediaSettings,
  useRemoveHistoryItem,
  useUpdateMediaSettings,
} from "@/components/smartrotom/behavior/media/libraryQueries"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useMediaIdentity } from "@/components/smartrotom/behavior/media/useMediaIdentity"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { showToast } from "@/components/smartrotom/behavior/media/undoToastBus"
import { isLinkedLogin, useServerCreators } from "../../_hooks/queries"
import { useClipsByIds, useUsersByIds, useUsersByLogins, useVideosByIds } from "../../_hooks/useTwitch"
import { MEWTWITCH_BASE } from "../../_utils/twitch"
import { RegionPanel } from "../../_components/RegionPanel"
import { Avatar, Button, CAPS, ConfirmDialog, I, IconButton, Panel, Skeleton, StatePanel, cx } from "../../_components/ui"

type RowKind = "live" | "clip" | "vod"

/** One line of either history, already reduced to what the table draws. */
interface Row {
  key: string
  kind: RowKind
  href: string
  /** The channel's login, for its page; empty when unknown. */
  login: string
  name: string
  title: string
  avatar?: string
  /** Epoch ms or an ISO date. */
  when: number | string
  /** Account rows only: what Quitar sends. */
  remove?: { itemKind: HistoryItemKind; itemId: string }
  /** Details still loading (account rows). */
  pending?: boolean
  /** The lookup answered without this item (removed on Twitch). */
  missing?: boolean
}

const TH = cx(CAPS, "h-9 px-2 text-left text-mtw-ink-3 first:pl-4 last:pr-4")
const TD = "px-2 first:pl-4 last:pr-4"
const LINK = "block min-h-8 truncate leading-8 transition-colors hover:text-mtw-pick-soft"

const KIND_OF: Record<HistoryItemKind, RowKind> = { stream: "live", clip: "clip", video: "vod" }

function hrefFor(kind: RowKind, id: string, login: string): string {
  if (kind === "vod") return `${MEWTWITCH_BASE}/video/${id}`
  if (kind === "clip") return `${MEWTWITCH_BASE}/clip/${id}`
  return `${MEWTWITCH_BASE}/stream/${login}`
}

/** This device's visits, with the names and titles the first phase stored next to each. */
function readDeviceRows(): Row[] {
  try {
    const json = localStorage.getItem(DEVICE_KEYS.twitch)
    const parsed: unknown = json ? JSON.parse(json) : []
    if (!Array.isArray(parsed)) return []
    return parsed
      .flatMap((raw: Record<string, unknown>): Row[] => {
        const entry = parseTwitchEntry(raw)
        if (!entry) return []
        const kind = KIND_OF[entry.itemKind]
        const str = (v: unknown) => (typeof v === "string" ? v : "")
        const login = kind === "live" ? entry.itemId : str(raw.login)
        const name = str(raw.name) || str(raw.streamer_name) || login
        return [
          {
            key: `${kind}-${entry.itemId}`,
            kind,
            href: hrefFor(kind, entry.itemId, login),
            login,
            name,
            title: str(raw.title),
            avatar: str(raw.avatar) || undefined,
            when: entry.watchedAt,
          },
        ]
      })
      .sort((a, b) => Number(b.when) - Number(a.when))
  } catch {
    return []
  }
}

function HistoryTable({ rows, onRemove, removeLabel }: { rows: Row[]; onRemove?: (row: Row) => void; removeLabel: (name: string) => string }) {
  // Square head for a linked Boffmedia player's own channel, round for everyone else (D-10).
  const creators = useServerCreators().data
  const t = useTranslations("mewtwitch.history")
  const { timeAgoLong } = useFormat()
  const kindLabel = (k: RowKind) => (k === "live" ? t("kindLive") : k === "clip" ? t("kindClip") : t("kindVod"))

  return (
    <div className="overflow-x-auto border border-mtw-line bg-mtw-surface">
      <table aria-label={t("title")} className="w-full min-w-[640px] table-fixed border-collapse">
        <colgroup>
          <col className="w-[28%]" />
          <col />
          <col className="w-[160px]" />
          {onRemove && <col className="w-14" />}
        </colgroup>
        <thead>
          <tr className="border-b border-mtw-line">
            <th scope="col" className={TH}>
              {t("channel")}
            </th>
            <th scope="col" className={TH}>
              {t("what")}
            </th>
            <th scope="col" className={cx(TH, "text-right")}>
              {t("when")}
            </th>
            {onRemove && (
              <th scope="col" className={cx(TH, "text-right")}>
                <span className="sr-only">{t("remove")}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const channelName = row.missing ? t("unknownChannel") : row.name
            return (
              <tr key={row.key} className="h-mtw-row border-b border-mtw-line-row last:border-b-0">
                <td className={TD}>
                  {row.pending ? (
                    <span className="flex items-center gap-2.5" role="status" aria-busy="true" aria-label={t("loading")}>
                      <Skeleton className="h-7 w-7 shrink-0 rounded-full" />
                      <Skeleton className="h-3 w-24" />
                    </span>
                  ) : (
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar kind={row.login && isLinkedLogin(creators, row.login) ? "player" : "external"} size={28} src={row.avatar} name={channelName} decorative />
                      {row.login ? (
                        <Link href={`${MEWTWITCH_BASE}/user/${row.login}`} className={cx(LINK, "min-w-0 flex-1 text-mtw-body font-semibold text-mtw-ink")}>
                          {channelName}
                        </Link>
                      ) : (
                        <span className="min-w-0 flex-1 truncate text-mtw-body font-semibold text-mtw-ink-3">{channelName}</span>
                      )}
                    </span>
                  )}
                </td>
                <td className={TD}>
                  <Link href={row.href} className={cx(LINK, "text-mtw-meta text-mtw-ink-2")}>
                    <span className="text-mtw-ink-3">{kindLabel(row.kind)}</span>
                    {row.missing ? ` · ${t("unavailable")}` : row.title ? ` · ${row.title}` : ""}
                  </Link>
                </td>
                <td className={cx(TD, "text-right text-mtw-meta text-mtw-ink-3")}>{timeAgoLong(row.when)}</td>
                {onRemove && (
                  <td className={cx(TD, "text-right")}>
                    <IconButton label={removeLabel(channelName)} onClick={() => onRemove(row)} className="ml-auto">
                      <I.x size={18} />
                    </IconButton>
                  </td>
                )}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function EmptyState({ device }: { device: boolean }) {
  const t = useTranslations("mewtwitch.history")
  return (
    <StatePanel
      kind="empty"
      title={device ? t("emptyTitle") : t("emptyAccountTitle")}
      body={device ? t("emptyBody") : t("emptyAccountBody")}
      actions={
        <Button variant="primary" href={MEWTWITCH_BASE}>
          {t("emptyAction")}
        </Button>
      }
    />
  )
}

function PageHead({ note, actions }: { note: string; actions?: React.ReactNode }) {
  const t = useTranslations("mewtwitch.history")
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h1 className="m-0 font-mtw-display text-mtw-h1 text-mtw-ink">{t("title")}</h1>
        <p className="m-0 text-mtw-meta text-mtw-ink-3">{note}</p>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/** What this device watched: the first phase's table, for visitors without a player. */
function DeviceHistory() {
  const t = useTranslations("mewtwitch.history")
  const [rows, setRows] = useState<Row[] | null>(null)

  useEffect(() => {
    setRows(readDeviceRows())
  }, [])

  return (
    <div className="mx-auto w-full max-w-mtw-page box-border flex flex-col gap-5 px-mtw-gutter pb-16 pt-7">
      <PageHead
        note={t("deviceOnly")}
        actions={
          rows && rows.length > 0 ? (
            <Button
              variant="outline"
              onClick={() => {
                clearDevice("twitch")
                setRows([])
              }}
            >
              {t("clear")}
            </Button>
          ) : undefined
        }
      />
      {rows === null && (
        <div role="status" aria-busy="true" aria-label={t("loading")}>
          <Skeleton className="h-36 w-full max-w-3xl" />
        </div>
      )}
      {rows && rows.length === 0 && <EmptyState device />}
      {rows && rows.length > 0 && <HistoryTable rows={rows} removeLabel={(n) => n} />}
    </div>
  )
}

/**
 * A player's history on the account (S-85): Canal, Qué, Cuándo, Quitar, with
 * Pausar historial and Borrar todo. The account stores ids and times only, so
 * names, titles and avatars come from Helix in one call per kind (users by
 * login, clips by id, videos by id, then the channels of those). While history
 * is paused the page says so and nothing new is recorded (B-43).
 */
function AccountHistory() {
  const t = useTranslations("mewtwitch.history")
  const errorText = useApiError()
  const online = useOnline()
  const history = useHistory("twitch")
  const settings = useMediaSettings()
  const updateSettings = useUpdateMediaSettings()
  const removeItem = useRemoveHistoryItem()
  const clearAll = useClearHistory("twitch")
  const [confirming, setConfirming] = useState(false)

  const entries = history.data?.pages.flatMap((p) => p.items) ?? []
  const paused = history.data?.pages[0]?.paused ?? settings.data?.historyPaused ?? false

  const logins = entries.filter((e) => (e.itemKind as string) === "stream").map((e) => e.itemId)
  const clipIds = entries.filter((e) => (e.itemKind as string) === "clip").map((e) => e.itemId)
  const videoIds = entries.filter((e) => (e.itemKind as string) === "video").map((e) => e.itemId)
  const streamUsers = useUsersByLogins(logins)
  const clips = useClipsByIds(clipIds)
  const videos = useVideosByIds(videoIds)
  const ownerIds = [...(clips.data ?? []).map((c) => c.broadcaster_id), ...(videos.data ?? []).map((v) => v.user_id)]
  const owners = useUsersByIds(ownerIds)

  const state = toRegionState(history, entries.length === 0, online)
  const detailsPending =
    (logins.length > 0 && streamUsers.isPending) ||
    (clipIds.length > 0 && clips.isPending) ||
    (videoIds.length > 0 && videos.isPending) ||
    (ownerIds.length > 0 && owners.isPending)

  const rows: Row[] = entries.flatMap((e): Row[] => {
    const itemKind = e.itemKind as HistoryItemKind
    const kind = KIND_OF[itemKind]
    if (!kind) return []
    const key = `${itemKind}-${e.itemId}`
    const remove = { itemKind, itemId: e.itemId }
    const base = { key, kind, remove, when: e.watchedAt as number | string }
    if (kind === "live") {
      const u = streamUsers.data?.find((x) => x.login.toLowerCase() === e.itemId.toLowerCase())
      return [
        {
          ...base,
          href: hrefFor(kind, e.itemId, e.itemId),
          login: e.itemId,
          name: u?.display_name ?? e.itemId,
          title: "",
          avatar: u?.profile_image_url,
          pending: streamUsers.isPending,
        },
      ]
    }
    const item = kind === "clip" ? clips.data?.find((c) => c.id === e.itemId) : videos.data?.find((v) => v.id === e.itemId)
    const lookup = kind === "clip" ? clips : videos
    const ownerId = item ? ("broadcaster_id" in item ? item.broadcaster_id : item.user_id) : ""
    const owner = owners.data?.find((u) => u.id === ownerId)
    return [
      {
        ...base,
        href: hrefFor(kind, e.itemId, ""),
        login: item ? ("broadcaster_id" in item ? (owner?.login ?? "") : item.user_login) : "",
        name: item ? ("broadcaster_name" in item ? item.broadcaster_name : item.user_name) : "",
        title: item?.title ?? "",
        avatar: owner?.profile_image_url,
        pending: lookup.isPending || (!!ownerId && owners.isPending && !owner),
        missing: lookup.isSuccess && !item,
      },
    ]
  })

  const onError = (error: unknown) => showToast({ message: errorText(error, t("actionError")) })
  const togglePause = () => updateSettings.mutate({ historyPaused: !paused }, { onError })

  const actions = (
    <>
      <Button variant="outline" onClick={togglePause} disabled={settings.isPending || updateSettings.isPending} aria-pressed={paused}>
        {paused ? t("resume") : t("pause")}
      </Button>
      {entries.length > 0 && (
        <Button variant="outline" onClick={() => setConfirming(true)}>
          {t("clearAll")}
        </Button>
      )}
    </>
  )

  return (
    <div className="mx-auto w-full max-w-mtw-page box-border flex flex-col gap-5 px-mtw-gutter pb-16 pt-7">
      <PageHead note={t("accountNote")} actions={actions} />
      {paused && (
        <Panel tone="pending" role="status" className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4">
          <p className="m-0 min-w-0 flex-1 text-mtw-body text-mtw-ink-2">{t("pausedNotice")}</p>
        </Panel>
      )}
      {state.kind === "loading" && (
        <div role="status" aria-busy="true" aria-label={t("loading")}>
          <Skeleton className="h-36 w-full max-w-3xl" />
        </div>
      )}
      {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
      {state.kind === "empty" && <EmptyState device={false} />}
      {state.kind === "ready" && (
        <>
          {detailsPending && <span className="sr-only" role="status">{t("loading")}</span>}
          <HistoryTable
            rows={rows}
            removeLabel={(name) => t("removeItem", { name })}
            onRemove={(row) => row.remove && removeItem.mutate({ provider: "twitch", ...row.remove }, { onError })}
          />
          {history.hasNextPage && (
            <div>
              <Button variant="outline" onClick={() => void history.fetchNextPage()} disabled={history.isFetchingNextPage}>
                {history.isFetchingNextPage ? t("loadingMore") : t("loadMore")}
              </Button>
            </div>
          )}
        </>
      )}
      <ConfirmDialog
        open={confirming}
        title={t("confirmTitle")}
        message={t("confirmMessage")}
        cancelLabel={t("cancel")}
        confirmLabel={t("clearAll")}
        pending={clearAll.isPending}
        onCancel={() => setConfirming(false)}
        onConfirm={() =>
          clearAll.mutate(undefined, {
            onSuccess: () => setConfirming(false),
            onError: (error) => {
              setConfirming(false)
              onError(error)
            },
          })
        }
      />
    </div>
  )
}

/** MewTwitch history (S-46, S-85): the account's for a player, this device's for everyone else. */
export function HistoryView() {
  const { kind } = useMediaIdentity()
  return kind === "player" ? <AccountHistory /> : <DeviceHistory />
}
