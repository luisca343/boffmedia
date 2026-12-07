import type { ReactNode } from "react"

/**
 * MewTwitch's inline SVG set (Twitch-Kit icons): viewBox 24, stroke 2,
 * currentColor, decorative (aria-hidden). Sizes are the boards' 16, 18, 20 and
 * the 24 px glyph of the offline state. Quality is a mono text button, not an
 * icon.
 */
export type IconSize = 16 | 18 | 20 | 24

export interface IconProps {
  size?: IconSize
  className?: string
}

function Svg({
  size = 20,
  className,
  fill,
  strokeWidth = 2,
  children,
}: IconProps & { fill?: boolean; strokeWidth?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? "currentColor" : "none"}
      stroke={fill ? "none" : "currentColor"}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  )
}

export const ScreenIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="12" rx="1.5" />
    <path d="M8 21h8" />
  </Svg>
)
export const GridIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="4" y="4" width="6.5" height="6.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" />
  </Svg>
)
export const HistoryIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
)
export const PlayIcon = (p: IconProps) => (
  <Svg {...p} fill>
    <path d="M7 4l14 8-14 8z" />
  </Svg>
)
export const PauseIcon = (p: IconProps) => (
  <Svg {...p} fill>
    <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
  </Svg>
)
export const VolumeIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 10v4h3l5 4V6l-5 4zM16 9a4 4 0 010 6M18.5 6.5a8 8 0 010 11" />
  </Svg>
)
export const MuteIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 10v4h3l5 4V6l-5 4zM16 9.5l5 5M21 9.5l-5 5" />
  </Svg>
)
export const FullscreenIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </Svg>
)
export const SearchIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Svg>
)
export const XIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
)
export const MenuIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7h16M4 12h16M4 17h16" />
  </Svg>
)
export const AlertIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 4l9 16H3zM12 10v4M12 17.5v.5" />
  </Svg>
)
export const OfflineIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M2 8.5a15 15 0 0120 0M5.5 12a10 10 0 0113 0M9 15.5a5 5 0 016 0M12 19h.01M3 3l18 18" />
  </Svg>
)
export const LinkIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
  </Svg>
)
export const ClipIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9h16v10H4zM4 9l2-4h3.5L7.5 9M11 9l2-4h3.5L14.5 9M18 9l1.5-3.5" />
  </Svg>
)
/** Previous clip: a chevron pointing up (the feed reads top to bottom). */
export const ChevronUpIcon = (p: IconProps) => (
  <Svg {...p} strokeWidth={2.2}>
    <path d="M6 15l6-6 6 6" />
  </Svg>
)
export const ChevronDownIcon = (p: IconProps) => (
  <Svg {...p} strokeWidth={2.2}>
    <path d="M6 9l6 6 6-6" />
  </Svg>
)
export const PipIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="1" />
    <rect x="12" y="12" width="6" height="4" fill="currentColor" />
  </Svg>
)
/** The wordmark's signal glyph: a dot with two arcs, drawn at 18 with stroke 2.2. */
export const SignalIcon = ({ className }: { className?: string }) => (
  <svg
    width={18}
    height={18}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.2}
    strokeLinecap="round"
    aria-hidden="true"
    focusable="false"
    className={className}
  >
    <circle cx="12" cy="12" r="2" fill="currentColor" />
    <path d="M7.5 7.5a6.4 6.4 0 000 9M16.5 7.5a6.4 6.4 0 010 9" />
  </svg>
)

/** Name-keyed access, `I.screen`, like the kit's specimen sheet. */
export const I = {
  screen: ScreenIcon,
  grid: GridIcon,
  history: HistoryIcon,
  play: PlayIcon,
  pause: PauseIcon,
  volume: VolumeIcon,
  mute: MuteIcon,
  fullscreen: FullscreenIcon,
  pip: PipIcon,
  x: XIcon,
  menu: MenuIcon,
  alert: AlertIcon,
  link: LinkIcon,
  signal: SignalIcon,
  clip: ClipIcon,
  chevronUp: ChevronUpIcon,
  chevronDown: ChevronDownIcon,
} as const
