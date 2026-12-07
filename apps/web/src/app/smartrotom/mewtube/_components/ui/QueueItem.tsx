import Link from "next/link"
import { cx } from "./cx"
import { Thumb } from "./Thumb"

/** Row of the watch page's queue. The current one sits on the raised tone and carries aria-current. */
export function QueueItem({
  href,
  thumb,
  title,
  meta,
  current,
}: {
  href: string
  thumb?: string
  title: string
  meta: string
  current?: boolean
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "true" : undefined}
      className={cx("group flex items-center gap-3 rounded-mtb-lg p-1.5", current && "bg-mtb-raised")}
    >
      <Thumb src={thumb} className="h-[74px] w-[132px] rounded-mtb-sm" badgeClassName="hidden" />
      <span className="flex min-w-0 flex-col gap-1">
        <span className="line-clamp-2 font-mtb text-mtb-meta font-semibold leading-[18px] text-mtb-ink transition-colors group-hover:text-mtb-accent-text">
          {title}
        </span>
        <span className={cx("text-mtb-small", current ? "text-mtb-accent-text" : "text-mtb-ink-3")}>{meta}</span>
      </span>
    </Link>
  )
}
