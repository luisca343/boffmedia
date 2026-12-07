import Link from "next/link"
import type { ReactNode } from "react"
import { Avatar } from "./Avatar"
import { ResumeBar } from "./ResumeBar"
import { Thumb } from "./Thumb"

export interface VideoCardProps {
  href: string
  thumb?: string
  title: string
  duration?: string
  channelName: string
  channelHref: string
  channelAvatar?: string
  /** Views and age, already formatted: "1,2 M visitas · hace 2 días". */
  meta: string
  /** False where the channel is already the page (the channel screen): the line is just the meta. */
  showChannel?: boolean
  /** Whole percent watched (5 to 95): draws the ResumeBar on the thumbnail. */
  progress?: number
  /** Extra overlay inside the thumbnail ("Seguir desde 17:02"). */
  overlay?: ReactNode
}

/**
 * 16:9 card. The thumbnail and title are one link to the watch page; the
 * channel is its own link on the meta line, so no link nests in another.
 * Hover moves the title colour only.
 */
export function VideoCard({
  href,
  thumb,
  title,
  duration,
  channelName,
  channelHref,
  channelAvatar,
  meta,
  showChannel = true,
  progress,
  overlay,
}: VideoCardProps) {
  return (
    <article className="flex min-w-0 flex-col gap-3">
      <Link href={href} className="group flex min-w-0 flex-col gap-3">
        <Thumb src={thumb} duration={duration} className="aspect-video w-full rounded-mtb-lg">
          {overlay}
          {progress !== undefined && <ResumeBar percent={progress} />}
        </Thumb>
        <span className="line-clamp-2 h-[42px] font-mtb text-mtb-card text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
          {title}
        </span>
      </Link>
      {showChannel ? (
        <div className="flex min-w-0 items-center gap-2 text-mtb-meta text-mtb-ink-3">
          <Avatar kind="external" size={24} src={channelAvatar} name={channelName} decorative />
          <Link
            href={channelHref}
            className="inline-flex min-h-8 min-w-0 items-center truncate text-mtb-ink-2 transition-colors hover:text-mtb-accent-text"
          >
            <span className="truncate">{channelName}</span>
          </Link>
          {meta && <span className="shrink-0">{meta}</span>}
        </div>
      ) : (
        meta && <div className="text-mtb-meta text-mtb-ink-3">{meta}</div>
      )}
    </article>
  )
}
