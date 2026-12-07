import { cx } from "./cx"

/** Static block on the raised tone. No animation, no gradient. */
export function Skeleton({ className }: { className?: string }) {
  return <span className={cx("block rounded-mtb-sm bg-mtb-raised", className)} />
}

/** One video card's worth of skeleton. */
export function CardSkeleton() {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Skeleton className="aspect-video w-full rounded-mtb-lg" />
      <Skeleton className="h-3.5 w-full" />
      <Skeleton className="h-3 w-3/5" />
    </div>
  )
}

/** A shelf of cards while it loads: aria-busy with a name, so it is not silent. */
export function ShelfSkeleton({ label, count = 8, className }: { label: string; count?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={label}
      className={cx("grid gap-5 [grid-template-columns:repeat(auto-fill,minmax(min(250px,100%),1fr))]", className)}
    >
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  )
}

/** A stack of result rows while a list loads. */
export function RowsSkeleton({ label, count = 4 }: { label: string; count?: number }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="flex flex-col gap-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-wrap gap-x-5 gap-y-3">
          <Skeleton className="h-36 w-64 max-w-full rounded-mtb-lg" />
          <div className="flex min-w-[200px] flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
        </div>
      ))}
    </div>
  )
}
