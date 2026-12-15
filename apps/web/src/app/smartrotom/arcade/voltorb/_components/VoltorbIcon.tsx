import { cn } from "@/lib/utils"

/** A 16-point star: the burst the canvas draws for a bomb. Built once, the same on server and client. */
const BURST = Array.from({ length: 16 }, (_, i) => {
  const angle = (i * Math.PI) / 8 - Math.PI / 2
  const radius = i % 2 === 0 ? 48 : 27
  return `${(50 + radius * Math.cos(angle)).toFixed(1)},${(50 + radius * Math.sin(angle)).toFixed(1)}`
}).join(" ")

/**
 * The hazard of the board, called «bomba»: a generic burst in the current text colour. It is
 * decoration: whatever it sits on (a card, a marker, a mark key) carries the spoken name.
 */
export default function BombBurst({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={cn("h-4 w-4 shrink-0", className)}>
      <polygon points={BURST} fill="currentColor" />
    </svg>
  )
}
