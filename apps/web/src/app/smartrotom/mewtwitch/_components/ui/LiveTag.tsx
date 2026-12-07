import type { ReactNode } from "react"
import { cx } from "./cx"

/**
 * The live tag (D-19): the word as written in `text-mtw-tag` on `mtw-live-fill`,
 * 22 px tall, never pulsing, no dot. The caller passes the translated label
 * ("EN VIVO").
 */
export function LiveTag({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-[22px] items-center bg-mtw-live-fill px-2 font-mtw-display text-mtw-tag text-white",
        className,
      )}
    >
      {children}
    </span>
  )
}

/** DESCONECTADO and FIN DE LA EMISIÓN: neutral status tags, mono, as written. */
export function StatusTag({
  children,
  tone = "avatar",
  className,
}: {
  children: ReactNode
  tone?: "avatar" | "pending"
  className?: string
}) {
  return (
    <span
      className={cx(
        "inline-flex h-[22px] items-center px-2 font-mtw-mono text-mtw-status text-white",
        tone === "avatar" ? "bg-mtw-avatar" : "bg-mtw-pending",
        className,
      )}
    >
      {children}
    </span>
  )
}
