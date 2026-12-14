/** The Bewear head, the canvas vector: two ears, a round head, a pale muzzle. Takes `currentColor`. */
export function BewearMark({ className }: { className?: string }) {
  return (
    <svg className={`pb-mark${className ? ` ${className}` : ""}`} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="8" cy="8" r="5" fill="currentColor" />
      <circle cx="24" cy="8" r="5" fill="currentColor" />
      <circle cx="16" cy="18" r="12" fill="currentColor" />
      <ellipse className="pb-mp" cx="16" cy="21" rx="8" ry="7" />
      <circle cx="12.5" cy="19" r="1.4" fill="currentColor" />
      <circle cx="19.5" cy="19" r="1.4" fill="currentColor" />
      <ellipse cx="16" cy="22.5" rx="2" ry="1.4" fill="currentColor" />
    </svg>
  )
}
