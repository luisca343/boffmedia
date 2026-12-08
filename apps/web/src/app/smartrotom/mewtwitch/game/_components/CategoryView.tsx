"use client"

import { useTranslations } from "next-intl"
import { useFormat } from "@boffmedia/ui/useFormat"
import { toRegionState } from "@/components/smartrotom/behavior/media/regionState"
import { useOnline } from "@/components/smartrotom/behavior/media/useOnline"
import { useGame, useStreamsForGame } from "../../_hooks/useTwitch"
import { useWallGames } from "../../_hooks/useWallGames"
import { MEWTWITCH_BASE, twitchThumb } from "../../_utils/twitch"
import { RegionPanel } from "../../_components/RegionPanel"
import { useTwitchStatus } from "../../_components/shell/status"
import { BlockSkeleton, BoffBadge, Button, Label, MonitorTile, RowsSkeleton, StatePanel, StreamTable } from "../../_components/ui"

/**
 * The category page (S-43): box art and h1, then the directory table filtered
 * to the category with 'Cargar más'. People of the server live in it come
 * first, above the table (S-73). An empty category says so and links to the
 * index; a failure never reads as empty.
 */
export function CategoryView({ id }: { id: string }) {
  const t = useTranslations("mewtwitch.category")
  const ts = useTranslations("mewtwitch.states")
  const tag = useTranslations("mewtwitch.tag")
  const tw = useTranslations("mewtwitch.wall")
  const online = useOnline()
  const game = useGame(id)
  const streams = useStreamsForGame(id)
  const { number } = useFormat()
  const serverLive = useWallGames().get(id) ?? []

  const seen = new Set<string>()
  const rows = (streams.data?.pages ?? []).flatMap((p) => p.items).filter((s) => !seen.has(s.id) && !!seen.add(s.id))
  const gameState = toRegionState(game, game.status === "success" && !game.data, online)
  const state = toRegionState(streams, rows.length === 0, online)
  const g = game.data ?? undefined
  useTwitchStatus(g ? t("status", { name: g.name }) : null)

  const failed = gameState.kind === "error" || gameState.kind === "offline" ? gameState : null
  return (
    <div className="mx-auto w-full max-w-mtw-page box-border flex flex-col gap-6 px-mtw-gutter pb-16 pt-7">
      {failed && <RegionPanel state={failed} />}
      {!failed && gameState.kind === "loading" && <BlockSkeleton label={ts("loadingCategory")} />}
      {!failed && gameState.kind === "empty" && (
        <StatePanel
          kind="unavailable"
          title={t("notFoundTitle")}
          body={t("notFoundBody")}
          actions={
            <Button variant="primary" href={`${MEWTWITCH_BASE}/categories`}>
              {t("seeCategories")}
            </Button>
          }
        />
      )}
      {!failed && g && (
        <>
          <div className="flex items-end gap-4">
            <span className="block h-20 w-[60px] shrink-0 overflow-hidden bg-mtw-select">
              {g.box_art_url && (
                <img src={twitchThumb(g.box_art_url, 120, 160)} alt="" className="block h-full w-full object-cover" />
              )}
            </span>
            <h1 className="m-0 font-mtw-display text-mtw-h1 text-mtw-ink [text-wrap:balance]">{g.name}</h1>
          </div>
          {serverLive.length > 0 && (
            <section aria-labelledby="mtw-cat-server" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 id="mtw-cat-server" className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">
                  {t("serverTitle")}
                </h2>
                <Label tone="live">{t("serverCount", { count: serverLive.length })}</Label>
              </div>
              <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(240px,100%),1fr))]">
                {serverLive.map((s) => (
                  <MonitorTile
                    key={s.twitchUserId}
                    href={`${MEWTWITCH_BASE}/stream/${s.login}`}
                    ariaLabel={tw("tileLabel", { name: s.displayName, count: s.viewerCount, display: number(s.viewerCount) })}
                    avatarKind={s.player ? "player" : "external"}
                    avatarSrc={s.profileImageUrl}
                    thumbnailSrc={twitchThumb(s.thumbnailUrl, 640, 360)}
                    name={s.displayName}
                    title={s.title}
                    liveLabel={tag("live")}
                    viewers={number(s.viewerCount)}
                    badge={String(s.source) === "linked" ? <BoffBadge /> : undefined}
                  />
                ))}
              </div>
            </section>
          )}
          {state.kind === "loading" && <RowsSkeleton label={ts("loadingStreams")} caption={t("loadingCaption")} />}
          {(state.kind === "error" || state.kind === "offline") && <RegionPanel state={state} />}
          {state.kind === "empty" && (
            <StatePanel
              kind="empty"
              title={t("emptyTitle", { name: g.name })}
              body={t("emptyBody")}
              actions={
                <Button variant="primary" href={`${MEWTWITCH_BASE}/categories`}>
                  {t("seeCategories")}
                </Button>
              }
            />
          )}
          {state.kind === "ready" && (
            <>
              <StreamTable streams={rows} rank label={g.name} />
              {streams.isFetchNextPageError && (
                <p role="alert" className="m-0 self-center text-mtw-body text-mtw-live-text">
                  {t("moreError")}
                </p>
              )}
              {streams.hasNextPage && (
                <Button
                  variant="outline"
                  className="self-center"
                  disabled={streams.isFetchingNextPage}
                  onClick={() => void streams.fetchNextPage()}
                >
                  {streams.isFetchingNextPage ? t("loadingMore") : t("loadMore")}
                </Button>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}
