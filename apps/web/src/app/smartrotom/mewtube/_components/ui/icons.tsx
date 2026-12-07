import type { ReactNode } from "react"

/**
 * MewTube's inline SVG set (Tube-Kit icons): viewBox 24, stroke 2,
 * currentColor, decorative (aria-hidden). Sizes are the boards' 14, 16, 18, 20
 * and the 30 px glyph inside the featured play disc.
 */
export type IconSize = 14 | 16 | 18 | 20 | 30

export interface IconProps {
  size?: IconSize
  className?: string
}

function Svg({
  size = 20,
  className,
  fill,
  children,
}: IconProps & { fill?: boolean; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill ? "currentColor" : "none"}
      stroke={fill ? "none" : "currentColor"}
      strokeWidth={2}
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
export const SearchIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </Svg>
)
export const ClockIcon = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Svg>
)
export const FullscreenIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
  </Svg>
)
export const CinemaIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="2.5" y="7" width="19" height="10" rx="2" />
  </Svg>
)
export const CaptionsIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M10.5 10.2a2.2 2.2 0 100 3.6M17 10.2a2.2 2.2 0 100 3.6" />
  </Svg>
)
export const AlertIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 4l9 16H3zM12 10v4M12 17.5v.5" />
  </Svg>
)
export const OfflineIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M3 3l18 18M8.5 16.5a5 5 0 017 0M5 12.9a10 10 0 015.2-2.8M19 12.9a10 10 0 00-2.6-1.9M2 9.3a15 15 0 014.2-2.5M22 9.3A15 15 0 0011.9 5M12 20h.01" />
  </Svg>
)
export const XIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
)
export const ChevronIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
)
export const LinkIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" />
  </Svg>
)
export const CheckIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
)
/** `filled` draws the solid heart of a liked video. */
export const HeartIcon = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Svg {...p} fill={filled}>
    <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.3a4.3 4.3 0 017.5 2.5C19.5 15.4 12 20 12 20z" />
  </Svg>
)

/** Picture-in-picture: the window with a small player in its corner (the Minirreproductor button). */
export const MiniPlayerIcon = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <rect x="12" y="11" width="6" height="5" rx="1" />
  </Svg>
)
/** Two corners moving apart: back to the full player. */
export const ExpandIcon = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 4H4v5M4 4l7 7M15 20h5v-5M20 20l-7-7" />
  </Svg>
)

/** Name-keyed access, `I.play`, like the kit's specimen sheet. */
export const I = {
  play: PlayIcon,
  pause: PauseIcon,
  volume: VolumeIcon,
  mute: MuteIcon,
  clock: ClockIcon,
  fullscreen: FullscreenIcon,
  cinema: CinemaIcon,
  captions: CaptionsIcon,
  x: XIcon,
  chevron: ChevronIcon,
  link: LinkIcon,
  check: CheckIcon,
  heart: HeartIcon,
  mini: MiniPlayerIcon,
  expand: ExpandIcon,
} as const
