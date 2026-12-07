import Link from "next/link"
import type { TwitchGame } from "../../types"
import { MEWTWITCH_BASE, twitchThumb } from "../../_utils/twitch"

/**
 * A category as one link: 3:4 box art over a one-line name. No rank, no viewer
 * or stream counts (AM-03: Twitch's categories endpoints carry none). Hover
 * changes the text colour only.
 */
export function CategoryTile({ game }: { game: Pick<TwitchGame, "id" | "name" | "box_art_url"> }) {
  const art = twitchThumb(game.box_art_url, 285, 380)
  return (
    <Link href={`${MEWTWITCH_BASE}/game/${game.id}`} className="group flex min-w-0 flex-col gap-2">
      <span className="block aspect-[3/4] overflow-hidden bg-mtw-select">
        {art && <img src={art} alt="" loading="lazy" className="block h-full w-full object-cover" />}
      </span>
      <span className="block truncate text-mtw-meta font-semibold text-mtw-ink transition-colors group-hover:text-mtw-pick-soft">
        {game.name}
      </span>
    </Link>
  )
}
