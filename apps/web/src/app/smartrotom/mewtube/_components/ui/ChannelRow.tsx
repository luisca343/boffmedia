import Link from "next/link"
import type { ReactNode } from "react"
import { Avatar } from "./Avatar"

/**
 * Channel result: a link with the round 64 avatar, name and (when public) the
 * subscriber count; `meta` may carry a ServerTag. `action` (Seguir) sits beside
 * the link, never inside it, so no control nests in a link.
 */
export function ChannelRow({
  href,
  name,
  avatar,
  meta,
  action,
}: {
  href: string
  name: string
  avatar?: string
  meta?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex min-h-24 flex-wrap items-center gap-x-4 gap-y-3 rounded-mtb-2xl bg-mtb-surface px-5 py-4">
      <Link href={href} className="group flex min-w-0 flex-[1_1_280px] flex-wrap items-center gap-x-4 gap-y-3">
        <Avatar kind="external" size={64} src={avatar} name={name} decorative />
        <span className="flex min-w-0 flex-[1_1_200px] flex-col gap-1">
          <span className="font-mtb-display text-mtb-row text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
            {name}
          </span>
          {meta && <span className="text-mtb-meta text-mtb-ink-3">{meta}</span>}
        </span>
      </Link>
      {action}
    </div>
  )
}
