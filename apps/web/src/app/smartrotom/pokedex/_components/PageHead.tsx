import type { ReactNode } from "react"

// Screen header for every secondary Pokédex screen: display title, one-line description, and
// optional meta stats. No kicker above the title: the sidebar and bottom bar already say which
// section this is, so an icon + tracked-caps "MOVIMIENTOS" over "Movimientos" only repeated it. Meta sits on the right where there is room
// and under the title on narrow screens, so neither squeezes the other.
export function PageHead({
  title,
  desc,
  meta,
}: {
  title: string
  desc: string
  meta?: ReactNode
}) {
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-3 border-b border-white/[0.08] pb-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <div className="min-w-0">
        <h1 className="m-0 mb-1 font-pk-display text-[1.625rem] font-bold tracking-tight text-pk-surface-50 sm:text-[1.75rem]">{title}</h1>
        <p className="m-0 max-w-[40rem] text-[0.875rem] leading-[1.55] text-pk-surface-400">{desc}</p>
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
