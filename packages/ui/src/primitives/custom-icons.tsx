import type { ReactNode, SVGProps } from "react"

export interface GoldCoinProps extends Omit<SVGProps<SVGSVGElement>, "width" | "height"> {
  size?: number
}

/** SmartRotom currency artwork; intentionally keeps its own gold palette. */
export function GoldCoin({ size = 18, ...props }: GoldCoinProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden focusable="false" {...props}>
      <defs>
        <radialGradient id="ar-coin-au" cx="35%" cy="30%" r="75%">
          <stop offset="0%" stopColor="#ffe9a3" />
          <stop offset="55%" stopColor="#f6c945" />
          <stop offset="100%" stopColor="#c98a1b" />
        </radialGradient>
      </defs>
      <circle cx="12" cy="12" r="10" fill="url(#ar-coin-au)" stroke="#8a5a10" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.2" fill="none" stroke="#8a5a10" strokeWidth="1" opacity=".55" />
      <path
        d="M12 7.6l1.35 2.74 3.02.44-2.18 2.13.51 3.01L12 14.5l-2.7 1.42.51-3.01-2.18-2.13 3.02-.44L12 7.6Z"
        fill="#8a5a10"
        opacity=".85"
      />
    </svg>
  )
}

export interface RookerMarkProps {
  size?: number
  filled?: boolean
  className?: string
}

/** Rooker wordmark artwork; explicit exception to the generic glyph registry. */
export function RookerMark({ size = 28, filled = true, className = "" }: RookerMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      {filled ? (
        <path
          fill="currentColor"
          d="M8 37C12 39 15 40 20 40L18 35C16 31 16 28 17 25C21 25 25 26 29 28C31 24 34 21 38 19C37 17 36 14 37 11L42 15L42 12L45 15L45 11L49 15L50 13L53 20L58 20L54 22C56 25 57 29 57 33C57 44 49 52 37 52C31 52 26 49 22 44L20 43C17 42 13 41 8 37Z"
        />
      ) : (
        <>
          <g fill="none" stroke="currentColor" strokeWidth={3.25} strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 37C12 39 15 40 20 40L18 35C16 31 16 28 17 25C21 25 25 26 29 28C31 24 34 21 38 19C37.2 16.4 36.7 13.5 37 11L42.5 15L44.5 10.5L48.5 15L50 13L53 20L58 20L54 22C56 25 57 29 57 33C57 44 49 52 37 52C31 52 26 49 22 44L20 43C17 42 13 41 8 37Z" />
            <path d="M30 35C34 32.5 39.5 33 43 38C39 40.5 34 39.5 30 35Z" />
          </g>
          <circle cx="46.5" cy="20" r="1.9" fill="currentColor" />
        </>
      )}
    </svg>
  )
}

export interface RotomMarkProps {
  size?: number
  filled?: boolean
  className?: string
}

/** Large SmartRotom brand artwork; separate from the small `Icon` glyph. */
export function RotomMark({ size = 28, filled = true, className = "" }: RotomMarkProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden="true">
      <g transform="rotate(-8 32 32)">
        {filled ? (
          <path
            fill="currentColor"
            fillRule="evenodd"
            d="M21 10H34L38 3L42 10H43A5 5 0 0 1 48 15V49A5 5 0 0 1 43 54H31L27.5 60.5L24 54H21A5 5 0 0 1 16 49V15A5 5 0 0 1 21 10ZM20.9 16.5A1.7 1.7 0 1 0 24.3 16.5A1.7 1.7 0 1 0 20.9 16.5ZM21.2 31A4.3 5.8 0 1 0 29.8 31A4.3 5.8 0 1 0 21.2 31ZM34.2 31A4.3 5.8 0 1 0 42.8 31A4.3 5.8 0 1 0 34.2 31ZM22.5 43Q32 46 41.5 43Q32 52 22.5 43Z"
          />
        ) : (
          <>
            <g fill="none" stroke="currentColor" strokeWidth={3.25} strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10H34L38 3L42 10H43A5 5 0 0 1 48 15V49A5 5 0 0 1 43 54H31L27.5 60.5L24 54H21A5 5 0 0 1 16 49V15A5 5 0 0 1 21 10Z" />
              <ellipse cx="25.5" cy="31" rx="4.3" ry="5.8" />
              <ellipse cx="38.5" cy="31" rx="4.3" ry="5.8" />
              <path d="M24 43.5Q32 49 40 43.5" />
            </g>
            <circle cx="22.6" cy="16.5" r="1.8" fill="currentColor" />
          </>
        )}
      </g>
    </svg>
  )
}

// One filled silhouette per type on a 24px grid, drawn to stay distinct at 11px
// inside a type-coloured block. Strokes only where a silhouette cannot carry the
// shape (ice, bug legs); those groups set their own stroke so the svg fill stays.
const POKEMON_TYPE_GLYPHS: Record<string, ReactNode> = {
  normal: <circle cx="12" cy="12" r="7.5" />,
  fire: <path d="M12.5 1.5c.4 3.6 2.4 5.6 4.2 7.7A7.5 7.5 0 0 1 12 22.5 7.3 7.3 0 0 1 4.5 15c0-3 1.4-5 3.2-6.4.1 2 .9 3.4 2.4 4.1-.6-4.3.5-8 2.4-11.2Z" />,
  water: <path d="M12 2s7 7.6 7 12.5a7 7 0 0 1-14 0C5 9.6 12 2 12 2Z" />,
  grass: <path d="M21.5 2.5C10.5 2.5 4 8.3 4 15.5c0 1.6.4 3 1 4.2L2.6 22.1l1.3 1.3 2.4-2.4A7.5 7.5 0 0 0 10.6 22.5c6.7 0 11.4-7 10.9-20Z" />,
  electric: <path d="M14 1.5 4 14h7l-2 8.5L20 10h-7l1-8.5Z" />,
  ice: <g fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round"><path d="M12 2.5v19M3.8 7.25l16.4 9.5M20.2 7.25 3.8 16.75" /></g>,
  fighting: <path fillRule="evenodd" d="M4.5 8.5A2.5 2.5 0 0 1 7 6h10.5A2.5 2.5 0 0 1 20 8.5V14a8 8 0 0 1-8 8h-1a6.5 6.5 0 0 1-6.5-6.5Zm4.6-2.5v5.5h1.4V6Zm4 0v5.5h1.4V6Z" />,
  poison: <path d="M12.5 2.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11ZM6 13.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8ZM17.5 15.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" />,
  ground: <path d="M2.5 5h19v3.6h-19Zm2.5 5.7h14v3.6H5Zm3 5.7h8V20H8Z" />,
  flying: <path d="M2 13C6 6 11 3 22 3c-2.6 4-6.4 7-11.2 9 4 0 7 .3 9.7 2.2C15.5 16.6 8 16.8 2 13Z" />,
  psychic: <path fillRule="evenodd" d="M12 5C6.6 5 2.8 8.8 1.5 12c1.3 3.2 5.1 7 10.5 7s9.2-3.8 10.5-7C21.2 8.8 17.4 5 12 5Zm0 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0 2.2a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z" />,
  bug: <><path d="M12 7.5a5 5 0 0 1 5 5V16a5 5 0 0 1-10 0v-3.5a5 5 0 0 1 5-5ZM12 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" /><g fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round"><path d="M7 12H3M7 17H3M17 12h4M17 17h4" /></g></>,
  rock: <path fillRule="evenodd" d="M8 2.5h7.5l6.5 7.5-2.8 11H4.8L2 11.5Zm3.2 3 1.4 4.8-3 3.2 1.2 5 1.3-.2-1-4.3 3-3.2-1.5-5.3Z" />,
  ghost: <path fillRule="evenodd" d="M4.5 22V10a7.5 7.5 0 0 1 15 0v12l-2.5-2-2.5 2-2.5-2-2.5 2-2.5-2Zm4.5-12a1.6 2 0 1 0 0 4 1.6 2 0 0 0 0-4Zm6 0a1.6 2 0 1 0 0 4 1.6 2 0 0 0 0-4Z" />,
  dragon: <path d="M4 21.5C4.5 12 9 5 17 2c-2.8 4.3-3.8 8.3-3.2 12.3L17.5 11c.6 5.8-3 9.6-8.2 10.5Z" />,
  dark: <path d="M21.5 13.5A9.5 9.5 0 1 1 10.5 2.5a7.5 7.5 0 0 0 11 11Z" />,
  steel: <path fillRule="evenodd" d="M12 1.8 20.8 6.9v10.2L12 22.2l-8.8-5.1V6.9Zm0 6.2a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" />,
  fairy: <path d="M12 1.5c1 5.6 4 9 10.5 10.5C16 13.5 13 16.9 12 22.5 11 16.9 8 13.5 1.5 12 8 10.5 11 7.1 12 1.5Z" />,
  // Move-damage categories share the badge, so they get glyphs too.
  physical: <path d="m12 2 2.2 5.3 5.6-1.9-2 5.4L22 13l-5.2 1.6 1.4 5.6-5.1-2.8L9.4 22l-.6-5.7L3 15.5l4.2-3.6L3.5 7l5.6.8Z" />,
  special: <path fillRule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19Zm0 3.5a6 6 0 1 0 0 12 6 6 0 0 0 0-12Zm0 2.8a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.4Z" />,
  status: <path fillRule="evenodd" d="M12 2.5a9.5 9.5 0 1 1 0 19 9.5 9.5 0 0 1 0-19ZM12 5v14a7 7 0 0 0 0-14Z" />,
}

/**
 * The built-in vector type glyphs: the fallback for `PokemonTypeGlyph` (pokemon-type-glyph.tsx)
 * while the host's type icon files load, or when a host does not serve them.
 */
export function PokemonTypeSvgGlyph({ type, size = 12 }: { type: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">
      {POKEMON_TYPE_GLYPHS[type] || POKEMON_TYPE_GLYPHS.normal}
    </svg>
  )
}

export function PokeballIcon({ size = 18, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="none" stroke={color} strokeWidth="1.8" />
      <path d="M2 12h20" stroke={color} strokeWidth="1.8" />
      <circle cx="12" cy="12" r="3.5" fill="none" stroke={color} strokeWidth="1.8" />
      <circle cx="12" cy="12" r="1.4" fill={color} />
    </svg>
  )
}

export type BallVariant = "ball-poke" | "ball-great" | "ball-ultra" | "ball-luxury" | "ball-quick"

const BALL_STYLES: Record<BallVariant, { top: string; btn: string }> = {
  "ball-poke": { top: "#ef4444", btn: "#e5e7eb" },
  "ball-great": { top: "#3b82f6", btn: "#e5e7eb" },
  "ball-ultra": { top: "#1f2937", btn: "#fbbf24" },
  "ball-luxury": { top: "#111827", btn: "#f59e0b" },
  "ball-quick": { top: "#38bdf8", btn: "#fde047" },
}

export const BALL_NAME: Record<BallVariant, string> = {
  "ball-poke": "Poké Ball",
  "ball-great": "Super Ball",
  "ball-ultra": "Ultra Ball",
  "ball-luxury": "Lujo Ball",
  "ball-quick": "Veloz Ball",
}

export interface PokeBallProps {
  size?: number
  variant?: BallVariant
  className?: string
}

export function PokeBall({ size = 18, variant = "ball-poke", className = "" }: PokeBallProps) {
  const colors = BALL_STYLES[variant] ?? BALL_STYLES["ball-poke"]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#fff" stroke="#0b1220" strokeWidth="1.4" />
      <path d="M1.3 12a10.7 10.7 0 0 1 21.4 0z" fill={colors.top} />
      <path d="M1 12h22" stroke="#0b1220" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="3.4" fill={colors.btn} stroke="#0b1220" strokeWidth="1.4" />
      <circle cx="12" cy="12" r="1.4" fill="#fff" stroke="#0b1220" strokeWidth="1" />
    </svg>
  )
}

export function WigglypopMark({ size = 23, className = "" }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M5 4h14a2.5 2.5 0 0 1 2.5 2.5v8A2.5 2.5 0 0 1 19 17h-6.5L7 21v-4H5a2.5 2.5 0 0 1-2.5-2.5v-8A2.5 2.5 0 0 1 5 4z"
        fill="#fff"
      />
      <circle cx="9.4" cy="10" r="1.5" fill="#ef4f97" />
      <circle cx="14.6" cy="10" r="1.5" fill="#ef4f97" />
      <path d="M9.6 12.6q2.4 2 4.8 0" stroke="#ef4f97" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  )
}
