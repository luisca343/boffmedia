"use client"

import Link from "next/link"
import { I, IconButton, ResumeBar, Skeleton, Thumb } from "../../_components/ui"

/**
 * One line of a Biblioteca list (Tube-Library): 112 x 63 thumbnail, title and a
 * meta line, and a round remove button on the right. The button is a sibling of
 * the link, never inside it. Without `href` the line is a plain label (a video
 * YouTube no longer returns), still removable.
 */
export function LibraryRow({
  href,
  thumb,
  title,
  meta,
  progress,
  removeLabel,
  onRemove,
  removing,
}: {
  href?: string
  thumb?: string
  title: string
  meta?: string
  /** Whole percent watched: the ResumeBar on the thumbnail. */
  progress?: number
  removeLabel?: string
  onRemove?: () => void
  removing?: boolean
}) {
  const body = (
    <>
      <Thumb src={thumb} className="h-[63px] w-28 rounded-mtb-md" badgeClassName="hidden">
        {progress !== undefined && <ResumeBar percent={progress} />}
      </Thumb>
      <span className="flex min-w-0 flex-col gap-1">
        <span
          className={
            href
              ? "line-clamp-2 font-mtb text-mtb-card text-mtb-ink transition-colors group-hover:text-mtb-accent-text"
              : "line-clamp-2 font-mtb text-mtb-card text-mtb-ink-2"
          }
        >
          {title}
        </span>
        {meta && <span className="truncate text-mtb-meta text-mtb-ink-3">{meta}</span>}
      </span>
    </>
  )
  return (
    <div className="flex min-h-[84px] items-center gap-3 border-t border-mtb-line py-2.5">
      {href ? (
        <Link href={href} className="group flex min-w-0 flex-1 items-center gap-4">
          {body}
        </Link>
      ) : (
        <div className="flex min-w-0 flex-1 items-center gap-4">{body}</div>
      )}
      {onRemove && removeLabel && (
        <IconButton label={removeLabel} onClick={onRemove} disabled={removing}>
          <I.x size={18} />
        </IconButton>
      )}
    </div>
  )
}

/** A row's skeleton while its video is being fetched. */
export function LibraryRowSkeleton() {
  return (
    <div className="flex min-h-[84px] items-center gap-4 border-t border-mtb-line py-2.5">
      <Skeleton className="h-[63px] w-28 rounded-mtb-md" />
      <div className="flex flex-1 flex-col gap-2">
        <Skeleton className="h-3.5 w-4/5" />
        <Skeleton className="h-3 w-2/5" />
      </div>
    </div>
  )
}
