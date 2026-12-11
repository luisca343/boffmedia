import type { ReactNode } from "react"

// Screen header for every secondary Pokédex screen: display title, one-line description, and
// optional meta stats. No kicker above the title: the sidebar and bottom bar already say which
// section this is, so an icon + tracked-caps "MOVIMIENTOS" over "Movimientos" only repeated it. Meta sits on the right where there is room
// and under the title on narrow screens, so neither squeezes the other.
export function PageHead({
  title,
  desc,
  meta,
  hideTitle,
  dense,
}: {
  title: string
  desc?: string
  meta?: ReactNode
  /** The Consulta pages: the active tab above already names the page, so the h1 stays for screen readers only and the head shrinks to one row. */
  hideTitle?: boolean
  /** Compact screens (small or short): the band's tab already names the page, so the title and description stay for screen readers only and the head is the meta row alone, so the content starts above the fold. */
  dense?: boolean
}) {
  if (hideTitle && !desc && !meta) return <h1 className="sr-only">{title}</h1>
  if (hideTitle) {
    return (
      <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="sr-only">{title}</h1>
        {desc ? <p className="m-0 min-w-0 flex-1 text-[0.875rem] leading-[1.45] text-pk-surface-400">{desc}</p> : <span className="flex-1" />}
        {meta}
      </div>
    )
  }
  return (
    <div className={`grid grid-cols-1 gap-x-6 gap-y-3 border-b border-white/[0.08] pb-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end ${dense ? "pk-compact:gap-y-0 pk-compact:pb-2" : ""}`}>
      <div className="min-w-0">
        <h1 className={`m-0 mb-1 font-pk-display text-[1.625rem] font-bold tracking-tight text-pk-surface-50 sm:text-[1.75rem] ${dense ? "pk-compact:sr-only" : ""}`}>{title}</h1>
        <p className={`m-0 max-w-[40rem] text-[0.875rem] leading-[1.55] text-pk-surface-400 ${dense ? "pk-compact:sr-only" : ""}`}>{desc}</p>
      </div>
      {meta && <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-pk-surface-400 sm:flex-col sm:items-end sm:text-right">{meta}</div>}
    </div>
  )
}

export function MetaStat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <span className="inline-flex items-baseline gap-1.5">
      {label}
      <b className="font-pk-display text-lg font-bold tabular-nums text-pk-surface-50 sm:text-xl">{value}</b>
    </span>
  )
}
