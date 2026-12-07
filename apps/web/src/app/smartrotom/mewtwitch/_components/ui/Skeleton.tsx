import { cx } from "./cx"
import { Panel } from "./Panel"

/** Static block on `mtw-select`. No animation, no gradient. */
export function Skeleton({ className }: { className?: string }) {
  return <span className={cx("block bg-mtw-select", className)} />
}

/**
 * Directory rows while they load (Twitch-States 'Cargando el directorio'):
 * static 44 px rows on `mtw-line-row` dividers and a mono sentence naming the
 * request. aria-busy with a name, so it is not silent.
 */
export function RowsSkeleton({ label, caption, count = 6 }: { label: string; caption: string; count?: number }) {
  return (
    <Panel tone="pending" role="status" aria-busy="true" aria-label={label} className="flex flex-col p-6">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex h-11 items-center gap-3 border-b border-mtw-line-row">
          <Skeleton className="h-9 w-16 shrink-0" />
          <Skeleton className="h-3 w-24 shrink-0" />
          <Skeleton className="h-3 flex-1" />
          <Skeleton className="h-3 w-10 shrink-0" />
        </div>
      ))}
      <span className="mt-4 font-mtw-mono text-mtw-num text-mtw-ink-3">{caption}</span>
    </Panel>
  )
}

/** The category grid while it loads: 3:4 blocks and a name bar. */
export function TilesSkeleton({ label, count = 8 }: { label: string; count?: number }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(120px,100%),1fr))]"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Skeleton className="aspect-[3/4] w-full" />
          <Skeleton className="h-3 w-3/4" />
        </div>
      ))}
    </div>
  )
}

/** A generic block of loading rows (channel page, live room). */
export function BlockSkeleton({ label, className }: { label: string; className?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className={cx("flex flex-col gap-3", className)}>
      <Skeleton className="aspect-video w-full max-w-3xl" />
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-3 w-1/3" />
    </div>
  )
}
