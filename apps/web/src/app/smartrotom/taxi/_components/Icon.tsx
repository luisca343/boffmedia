import type { ComponentProps } from "react"
import { makeIconComponent } from "@/components/smartrotom/behavior/makeIconComponent"
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  ClockIcon,
  Crosshair,
  ExternalLink,
  Flag,
  Gift,
  Layers,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Repeat,
  Search,
  Star,
  Users,
  X,
  type IconGlyph,
} from "@boffmedia/ui"

/**
 * The taxi's icon set: registry glyphs only. The registry has no up chevron, so `chevU` is
 * ChevronDown and the «Desglose» toggle rotates it with a class.
 */
const MAP = {
  search: Search,
  x: X,
  star: Star,
  clock: ClockIcon,
  flag: Flag,
  nav: Navigation,
  plus: Plus,
  minus: Minus,
  locate: Crosshair,
  fit: Maximize2,
  layers: Layers,
  check: Check,
  chevU: ChevronDown,
  chevR: ChevronRight,
  ext: ExternalLink,
  repeat: Repeat,
  alert: AlertTriangle,
  gift: Gift,
  users: Users,
} as const satisfies Record<string, IconGlyph>

export type IconName = keyof typeof MAP

/** `stroke` is a WIDTH, not a colour. */
export const Icon = makeIconComponent(MAP, {
  size: 16,
  strokeWidth: 2,
  className: (c) => (c ? `tx-ic ${c}` : "tx-ic"),
})

export type IconProps = ComponentProps<typeof Icon>
