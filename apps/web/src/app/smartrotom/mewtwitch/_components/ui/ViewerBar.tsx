import { cx } from "./cx"

/**
 * Viewers as a mono number over a 3 px bar. The bar is scaled to the largest row on
 * screen (`max`) and is decoration: the number says everything, so nothing
 * is carried by colour alone.
 */
export function ViewerBar({
  value,
  max,
  display,
  className,
}: {
  value: number
  max: number
  /** The formatted number, from the viewer's locale. */
  display: string
  className?: string
}) {
  const pct = max > 0 ? Math.max(2, Math.min(100, Math.round((value / max) * 100))) : 0
  return (
    <span className={cx("flex flex-col items-end gap-[5px]", className)}>
      <span className="font-mtw-mono text-mtw-meta font-semibold text-mtw-ink">{display}</span>
      <span aria-hidden="true" className="flex h-[3px] w-full justify-end bg-mtw-select">
        <span className="h-[3px] bg-mtw-live" style={{ width: `${pct}%` }} />
      </span>
    </span>
  )
}
