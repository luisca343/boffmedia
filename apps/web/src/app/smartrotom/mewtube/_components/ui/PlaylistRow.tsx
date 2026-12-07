import Link from "next/link"
import { Thumb } from "./Thumb"

/** Playlist in the search aside: one link to the first video with the list as its queue. */
export function PlaylistRow({ href, thumb, title, meta }: { href: string; thumb?: string; title: string; meta: string }) {
  return (
    <Link href={href} className="group flex h-[76px] items-center gap-3 border-t border-mtb-line">
      <Thumb src={thumb} className="h-[54px] w-24 rounded-mtb-sm" />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="truncate font-mtb text-mtb-meta font-semibold text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
          {title}
        </span>
        <span className="truncate text-mtb-small text-mtb-ink-3">{meta}</span>
      </span>
    </Link>
  )
}
