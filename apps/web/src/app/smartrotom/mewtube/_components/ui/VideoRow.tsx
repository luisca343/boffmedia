import Link from "next/link"
import { Avatar } from "./Avatar"
import { ResumeBar } from "./ResumeBar"
import { Thumb } from "./Thumb"

export interface VideoRowProps {
  href: string
  thumb?: string
  title: string
  duration?: string
  meta: string
  description?: string
  channelName: string
  channelHref: string
  channelAvatar?: string
  /** Whole percent watched (5 to 95): draws the ResumeBar on the thumbnail. */
  progress?: number
}

/** Search result row: 256x144 thumbnail, one-line title, meta, two-line description, channel link. */
export function VideoRow({
  href,
  thumb,
  title,
  duration,
  meta,
  description,
  channelName,
  channelHref,
  channelAvatar,
  progress,
}: VideoRowProps) {
  return (
    <article className="flex flex-wrap gap-x-5 gap-y-3">
      {/* The title link below already names the destination; the thumbnail link stays out of the tab order. */}
      <Link href={href} tabIndex={-1} aria-hidden="true" className="block h-36 w-64 max-w-full shrink-0">
        <Thumb src={thumb} duration={duration} className="h-36 w-64 max-w-full rounded-mtb-lg">
          {progress !== undefined && <ResumeBar percent={progress} />}
        </Thumb>
      </Link>
      <div className="flex min-w-0 flex-[1_1_280px] flex-col gap-1.5 pt-0.5">
        <Link
          href={href}
          className="min-h-8 truncate font-mtb-display text-mtb-row text-mtb-ink transition-colors hover:text-mtb-accent-text"
        >
          {title}
        </Link>
        {meta && <span className="text-mtb-meta text-mtb-ink-3">{meta}</span>}
        {description && <p className="m-0 line-clamp-2 text-mtb-body text-mtb-ink-2">{description}</p>}
        <div className="mt-1 flex min-w-0 items-center gap-2 text-mtb-meta text-mtb-ink-2">
          <Avatar kind="external" size={24} src={channelAvatar} name={channelName} decorative />
          <Link
            href={channelHref}
            className="inline-flex min-h-8 min-w-0 items-center transition-colors hover:text-mtb-accent-text"
          >
            <span className="truncate">{channelName}</span>
          </Link>
        </div>
      </div>
    </article>
  )
}
