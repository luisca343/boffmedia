"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { isLinkedLogin, useServerCreators, useWall } from "../../_hooks/queries"
import { useSearch } from "../../_hooks/useTwitch"
import { useWallGames } from "../../_hooks/useWallGames"
import type { TwitchGame, TwitchSearchChannel } from "../../types"
import { MEWTWITCH_BASE, twitchThumb } from "../../_utils/twitch"
import { withServerCreators } from "../../_utils/serverSearch"
import { RegionPanel } from "../../_components/RegionPanel"
import { useTwitchStatus } from "../../_components/shell/status"
import { Avatar, BoffBadge, Button, Chip, FollowButton, RowsSkeleton, StatePanel, StreamTable } from "../../_components/ui"

export type SearchType = "all" | "live" | "channels" | "categories"
const CHIPS: SearchType[] = ["all", "live", "channels", "categories"]

function ChannelRow({ c, ofServer }: { c: TwitchSearchChannel; ofServer: boolean }) {
  const t = useTranslations("mewtwitch.search")
  return (
    <div className="flex h-16 items-center gap-3 border-b border-mtw-line-row px-4 last:border-b-0">
      <Link href={`${MEWTWITCH_BASE}/user/${c.broadcaster_login}`} className="group flex min-w-0 flex-1 items-center gap-3">
        <Avatar kind={ofServer ? "player" : "external"} size={40} src={c.thumbnail_url} name={c.display_name} decorative />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="truncate font-semibold text-mtw-ink transition-colors group-hover:text-mtw-pick-soft">{c.display_name}</span>
            {ofServer && <BoffBadge />}
          </span>
          {c.is_live ? (
            <span className="flex min-w-0 items-center gap-1.5 text-mtw-num text-mtw-live-text">
              <span aria-hidden="true" className="h-[7px] w-[7px] shrink-0 rounded-full bg-mtw-live" />
              <span className="truncate font-mtw">{c.game_name ? t("liveIn", { game: c.game_name }) : t("live")}</span>
            </span>
          ) : (
            <span className="truncate text-mtw-num text-mtw-ink-3">{t("offline")}</span>
          )}
        </span>
      </Link>
      <FollowButton channelId={c.id} />
    </div>
  )
}

function CategoryRow({ g, serverNow }: { g: TwitchGame; serverNow: number }) {
  const t = useTranslations("mewtwitch.search")
  const art = twitchThumb(g.box_art_url, 120, 160)
  return (
    <Link
      href={`${MEWTWITCH_BASE}/game/${g.id}`}
      className="group flex items-center gap-3.5 border border-mtw-line bg-mtw-surface p-3"
    >
      <span className="block h-20 w-[60px] shrink-0 overflow-hidden bg-mtw-select">
        {art && <img src={art} alt="" loading="lazy" className="block h-full w-full object-cover" />}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-semibold text-mtw-ink transition-colors group-hover:text-mtw-pick-soft">{g.name}</span>
        {serverNow > 0 && <span className="truncate text-mtw-num text-mtw-pick-text">{t("serverNow", { count: serverNow })}</span>}
      </span>
    </Link>
  )
}

/**
 * Twitch-Search (S-44): `q` and `type` live in the URL, the TwitchBar field holds
 * the query, chips Todo / Directos / Canales / Categorías (no counts). Three Helix
 * calls at most. A failure is an error panel, never "Nada para...". Channels the
 * server linked to a player carry the square head and BOFF; categories with
 * people of Boffmedia live say how many (S-73).
 */
export function SearchView({ q, type }: { q: string; type: SearchType }) {
  const t = useTranslations("mewtwitch.search")
  const ts = useTranslations("mewtwitch.states")
  const router = useRouter()
  const online = useOnline()
  const search = useSearch(q)
  const creators = useServerCreators().data
  const wallGames = useWallGames()
  const wallLive = useWall().data?.live
  const result = search.data
  // Linked creators Twitch's ranking left out are added first (see withServerCreators).
  const allChannels = result ? withServerCreators(result.channels, creators, wallLive, q) : []
  const empty = !!result && allChannels.length === 0 && result.categories.length === 0 && result.streams.length === 0
  const state = toRegionState(search, empty, online)
  useTwitchStatus(q ? t("status", { query: q }) : null)

  // The board lists the server's channels first; Twitch's own order is kept inside each group.
  const channels = allChannels
    .map((c) => ({ c, ofServer: isLinkedLogin(creators, c.broadcaster_login) }))
    .sort((a, b) => Number(b.ofServer) - Number(a.ofServer))

  const setType = (next: SearchType) => {
    const sp = new URLSearchParams({ q })
    if (next !== "all") sp.set("type", next)
    router.replace(`${MEWTWITCH_BASE}/search?${sp.toString()}`, { scroll: false })
  }
  const label = (c: SearchType) =>
    c === "all" ? t("chipAll") : c === "live" ? t("chipLive") : c === "channels" ? t("chipChannels") : t("chipCategories")

  if (!q) {
    return (
      <div className="mx-auto w-full max-w-mtw-page px-mtw-gutter pb-16 pt-5">
        <StatePanel
          kind="empty"
          title={t("startTitle")}
          body={t("startBody")}
          actions={
            <Button variant="outline" href={`${MEWTWITCH_BASE}/categories`}>
              {t("seeCategories")}
            </Button>
          }
        />
      </div>
    )
  }

  const showChannels = type === "all" || type === "channels"
  const showCategories = type === "all" || type === "categories"
  const showStreams = type === "all" || type === "live"

  return (
    <div className="mx-auto w-full max-w-mtw-page box-border flex flex-col gap-9 px-mtw-gutter pb-16 pt-5">
      <div role="group" aria-label={t("typeLabel")} className="flex flex-wrap gap-2">
        {CHIPS.map((c) => (
          <Chip key={c} pressed={type === c} onClick={() => setType(c)}>
            {label(c)}
          </Chip>
        ))}
      </div>

      {state.kind === "loading" && <RowsSkeleton label={ts("loadingSearch")} caption={t("loadingCaption")} />}
      {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
      {state.kind === "empty" && (
        <StatePanel
          kind="empty"
          title={t("emptyTitle", { query: q })}
          body={t("emptyBody")}
          actions={
            <Button variant="outline" href={`${MEWTWITCH_BASE}/categories`}>
              {t("seeCategories")}
            </Button>
          }
        />
      )}
      {state.kind === "ready" && result && (
        <>
          {(showChannels && channels.length > 0) || (showCategories && result.categories.length > 0) ? (
            <div className="flex flex-wrap items-start gap-x-6 gap-y-7">
              {showChannels && channels.length > 0 && (
                <section className="flex min-w-0 flex-[1.6_1_440px] flex-col gap-3">
                  <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">{t("channels")}</h2>
                  <div className="border border-mtw-line-2 bg-mtw-surface">
                    {channels.map(({ c, ofServer }) => (
                      <ChannelRow key={c.id} c={c} ofServer={ofServer} />
                    ))}
                  </div>
                </section>
              )}
              {showCategories && result.categories.length > 0 && (
                <section className="flex min-w-0 flex-[1_1_300px] flex-col gap-3">
                  <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">{t("categories")}</h2>
                  <div className="flex flex-col gap-3">
                    {result.categories.map((g) => (
                      <CategoryRow key={g.id} g={g} serverNow={wallGames.get(g.id)?.length ?? 0} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : null}
          {showStreams && result.streams.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">{t("streams")}</h2>
              <StreamTable streams={result.streams} label={t("streams")} />
            </section>
          )}
          {!(
            (showChannels && channels.length > 0) ||
            (showCategories && result.categories.length > 0) ||
            (showStreams && result.streams.length > 0)
          ) && (
            <StatePanel
              kind="empty"
              title={t("emptyTypeTitle", { query: q })}
              body={t("emptyTypeBody")}
              actions={
                <Button variant="outline" onClick={() => setType("all")}>
                  {t("chipAll")}
                </Button>
              }
            />
          )}
        </>
      )}
    </div>
  )
}
