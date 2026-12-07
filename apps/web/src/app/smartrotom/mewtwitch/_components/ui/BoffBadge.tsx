import { cx } from "./cx"

/** "BOFF": a coined word, never translated. Mono 600 11 px, white on `mtw-btn`, 18 px tall. */
export function BoffBadge({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex h-[18px] items-center rounded-[4px] bg-mtw-btn px-1.5 font-mtw-mono text-mtw-status text-white",
        className,
      )}
    >
      BOFF
    </span>
  )
}
