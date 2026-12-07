/** A static row of 2.6 px accent bulbs every 20 px, drawn flat as an SVG pattern. Decorative. */
export function Marquee({ id }: { id: string }) {
  const pattern = `mtb-bulbs-${id}`
  return (
    <svg aria-hidden="true" focusable="false" width="100%" height="12" className="block text-mtb-accent">
      <defs>
        <pattern id={pattern} width="20" height="12" patternUnits="userSpaceOnUse">
          <circle cx="10" cy="6" r="2.6" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="100%" height="12" fill={`url(#${pattern})`} />
    </svg>
  )
}
