"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import type { WallStreamDto } from "@boffmedia/shared"
import { useGame } from "../../_hooks/useTwitch"
import { useWallGames } from "../../_hooks/useWallGames"
import { MEWTWITCH_BASE, twitchThumb } from "../../_utils/twitch"
import { Label, Panel } from "../../_components/ui"

function ServerCategoryTile({ gameId, streams }: { gameId: string; streams: WallStreamDto[] }) {
  const t = useTranslations("mewtwitch.categories")
  const game = useGame(gameId)
  const art = twitchThumb(game.data?.box_art_url, 120, 160)
  const name = streams[0]?.gameName ?? game.data?.name ?? ""
  const who = streams.map((s) => s.displayName).join(", ")
  return (
    <Link href={`${MEWTWITCH_BASE}/game/${gameId}`} className="group block min-w-0">
      <Panel tone="live" className="flex items-center gap-3.5 p-3">
        <span className="block h-20 w-[60px] shrink-0 overflow-hidden bg-mtw-select">
          {art && <img src={art} alt="" loading="lazy" className="block h-full w-full object-cover" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate font-mtw text-mtw-name text-mtw-ink transition-colors group-hover:text-mtw-pick-soft">
            {name}
          </span>
          <span className="truncate font-mtw text-mtw-num text-mtw-pick-text">
            {t("serverNow", { count: streams.length })}
          </span>
          <span className="truncate font-mtw text-mtw-meta text-mtw-ink-2">{who}</span>
        </span>
      </Panel>
    </Link>
  )
}

/**
 * Twitch-Categories, server block (D-44, S-73): the categories where someone of
 * Boffmedia is live now, from the wall grouped by category. Absent when nobody
 * is on air (and while the wall loads or fails: the directory below says its
 * own state).
 */
export function ServerCategories() {
  const t = useTranslations("mewtwitch.categories")
  const byGame = useWallGames()
  if (byGame.size === 0) return null
  const streams = [...byGame.values()].reduce((n, list) => n + list.length, 0)
  const groups = [...byGame.entries()].sort((a, b) => b[1].length - a[1].length)
  return (
    <section aria-labelledby="mtw-server-cats" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="mtw-server-cats" className="m-0 font-mtw-display text-mtw-h3 text-mtw-ink">
          {t("serverTitle")}
        </h2>
        <Label tone="live">{t("serverCount", { streams, categories: byGame.size })}</Label>
      </div>
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr))]">
        {groups.map(([gameId, list]) => (
          <ServerCategoryTile key={gameId} gameId={gameId} streams={list} />
        ))}
      </div>
    </section>
  )
}
