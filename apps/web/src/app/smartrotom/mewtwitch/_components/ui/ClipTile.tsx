import Link from "next/link"
import type { MouseEvent } from "react"
import type { TwitchClip } from "../../types"
import { formatSeconds } from "../../_utils/format"
import { twitchThumb } from "../../_utils/twitch"
import { cx } from "./cx"

/**
 * A clip as ONE link: 16:9 thumbnail with its length in mono, a one-line title
 * and one line below (channel, or views). Hover changes the text colour only.
 * `onClick` lets the feed select the clip in place; the `href` still opens it
 * when the link is followed any other way.
 */
export function ClipTile({
  clip,
  href,
  sub,
  onClick,
  className,
}: {
  clip: Pick<TwitchClip, "title" | "thumbnail_url" | "duration">
  href: string
  sub?: string
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
  className?: string
}) {
  const thumb = twitchThumb(clip.thumbnail_url, 480, 270)
  return (
    <Link href={href} onClick={onClick} className={cx("group flex min-w-0 flex-col gap-1.5", className)}>
      <span className="relative block aspect-video overflow-hidden bg-mtw-select">
        {thumb && (
          <img
            src={thumb}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="block h-full w-full object-cover"
          />
        )}
        <span className="absolute bottom-1.5 right-1.5 bg-mtw-bg px-1.5 py-0.5 font-mtw-mono text-mtw-num text-mtw-ink">
          {formatSeconds(clip.duration)}
        </span>
      </span>
      <span className="block truncate text-mtw-meta font-semibold text-mtw-ink transition-colors group-hover:text-mtw-pick-soft">
        {clip.title}
      </span>
      {sub && <span className="block truncate text-mtw-num text-mtw-ink-3">{sub}</span>}
    </Link>
  )
}
