/** "En directo": 24 px red tag with the word and a 6 px dot beside it. Sentence case, no pulse. The caller passes the word. */
export function LiveTag({ label, className }: { label: string; className?: string }) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1.5 rounded-mtb-xs bg-mtb-live px-[9px] font-mtb text-mtb-small font-semibold text-mtb-live-ink ${className ?? ""}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-mtb-live-ink" />
      {label}
    </span>
  )
}
