import { cn } from "../cn"

/**
 * Win / draw / loss ratio bar with an optional right-aligned rate label.
 */
export function DkSplit({
  win,
  loss,
  draw = 0,
  rate,
  className,
}: {
  win: number
  loss: number
  draw?: number
  rate?: number | null
  className?: string
}) {
  const total = win + loss + draw || 1
  const pct = (n: number) => `${(n / total) * 100}%`
  const rateTone = rate == null ? "text-txt-dim" : rate >= 50 ? "text-ok" : "text-bad"
  return (
    <span className={cn("inline-flex w-full min-w-0 items-center gap-2", className)}>
      <span className="flex h-[0.4375rem] min-w-[2.5rem] flex-1 overflow-hidden border border-solid border-line bg-base">
        <i style={{ width: pct(win) }} className="block h-full bg-ok" />
        <i style={{ width: pct(draw) }} className="block h-full bg-warn" />
        <i style={{ width: pct(loss) }} className="block h-full bg-bad opacity-80" />
      </span>
      {rate !== undefined && (
        <span className={cn("w-[2.375rem] flex-none text-right font-mono text-11 font-bold leading-none", rateTone)}>
          {rate == null ? "—" : `${rate}%`}
        </span>
      )}
    </span>
  )
}
