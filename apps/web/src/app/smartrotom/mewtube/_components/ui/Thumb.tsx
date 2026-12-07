import type { ReactNode } from "react"
import { cx } from "./cx"

/**
 * Thumbnail box: image on the raised tone while it loads, duration badge
 * bottom right. The parent decides the size and radius through `className`.
 */
export function Thumb({
  src,
  duration,
  className,
  badgeClassName = "bottom-2 right-2",
  children,
}: {
  src?: string
  duration?: string
  className?: string
  badgeClassName?: string
  /** Absolutely placed overlays: a ResumeBar, a resume button. */
  children?: ReactNode
}) {
  return (
    <span className={cx("relative block shrink-0 overflow-hidden bg-mtb-raised", className)}>
      {src && <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />}
      {duration && (
        <span
          className={cx(
            "absolute rounded-mtb-xs bg-mtb-bg px-1.5 py-[3px] text-mtb-small tabular-nums text-mtb-ink",
            badgeClassName,
          )}
        >
          {duration}
        </span>
      )}
      {children}
    </span>
  )
}
