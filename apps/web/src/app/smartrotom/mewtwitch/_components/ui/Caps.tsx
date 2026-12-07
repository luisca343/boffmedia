import type { ReactNode } from "react"
import { cx } from "./cx"

/**
 * The classes of the only tracked-caps element (D-19): table column headers,
 * the channel tiles' labels, the chat's "Conectado" and error codes. Nothing
 * else in MewTwitch is uppercase.
 */
export const CAPS = "font-mtw-mono text-mtw-caps font-semibold uppercase"

export function Caps({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode
  tone?: "muted" | "ok" | "live"
  className?: string
}) {
  return (
    <span
      className={cx(
        CAPS,
        tone === "ok" ? "text-mtw-ok-text" : tone === "live" ? "text-mtw-live-text" : "text-mtw-ink-3",
        className,
      )}
    >
      {children}
    </span>
  )
}
