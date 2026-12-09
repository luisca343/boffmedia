/** The route: a dashed beam crawling from the player to the destination. */
export function RouteBeam({
  from,
  to,
  width,
  height,
  reduceMotion,
}: {
  from: { x: number; y: number }
  to: { x: number; y: number }
  width: number
  height: number
  reduceMotion: boolean
}) {
  return (
    <svg className="pointer-events-none absolute inset-0" width={width} height={height} aria-hidden="true">
      <defs>
        <linearGradient id="tx-beam" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="rgb(var(--tx-blue-400))" />
          <stop offset="100%" stopColor="rgb(var(--tx-accent))" />
        </linearGradient>
      </defs>
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="rgb(10 20 50 / 0.55)"
        strokeWidth={7}
        strokeLinecap="round"
      />
      <line
        x1={from.x}
        y1={from.y}
        x2={to.x}
        y2={to.y}
        stroke="url(#tx-beam)"
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeDasharray="2 11"
        className={reduceMotion ? undefined : "animate-tx-beam motion-reduce:animate-none"}
      />
    </svg>
  )
}
