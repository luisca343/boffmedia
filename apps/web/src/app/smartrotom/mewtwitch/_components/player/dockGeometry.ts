import { MEWTWITCH_BASE } from "../../_utils/twitch"

/** A rectangle in viewport pixels. */
export interface Box {
  left: number
  top: number
  width: number
  height: number
}

export interface HostPlacement {
  box: Box
  /** `clip-path` value that cuts the part of the embed outside the scroller. */
  clip: string
  /** True when nothing of the slot is inside the bounds (scrolled fully away). */
  hidden: boolean
}

/**
 * Where the persistent embed host goes to sit exactly over `slot`, cut to
 * `bounds` (the scrolling `<main>`), so a slot scrolled under the TwitchBar or
 * the RotomNav never lets the picture draw over them (D-54).
 */
export function placeOver(slot: Box, bounds: Box): HostPlacement {
  const right = slot.left + slot.width
  const bottom = slot.top + slot.height
  const top = Math.min(slot.height, Math.max(0, bounds.top - slot.top))
  const left = Math.min(slot.width, Math.max(0, bounds.left - slot.left))
  const cutRight = Math.min(slot.width, Math.max(0, right - (bounds.left + bounds.width)))
  const cutBottom = Math.min(slot.height, Math.max(0, bottom - (bounds.top + bounds.height)))
  const hidden = top + cutBottom >= slot.height || left + cutRight >= slot.width
  const round = (n: number) => Math.round(n * 100) / 100
  const edge = (n: number) => `${round(n)}px`
  return {
    box: {
      left: round(slot.left),
      top: round(slot.top),
      width: round(slot.width),
      height: round(slot.height),
    },
    clip:
      top || cutRight || cutBottom || left
        ? `inset(${edge(top)} ${edge(cutRight)} ${edge(cutBottom)} ${edge(left)})`
        : "none",
    hidden,
  }
}

/** A screen-px rect in the px of an element zoomed by `z` (the big-screen zoom on .mtw-app). */
export function scaleBox(b: Box, z: number): Box {
  if (z === 1) return b
  return { left: b.left / z, top: b.top / z, width: b.width / z, height: b.height / z }
}

export function sameBox(a: Box | null, b: Box): boolean {
  return !!a && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height
}

/** The live room's path for a channel, as the app links to it. */
export function liveRoomPath(login: string): string {
  return `${MEWTWITCH_BASE}/stream/${login.toLowerCase()}`
}

/** True when `pathname` is the live room of `login` (case and a trailing slash do not matter). */
export function isLiveRoom(pathname: string | null, login: string): boolean {
  if (!pathname || !login) return false
  return pathname.replace(/\/+$/, "").toLowerCase() === liveRoomPath(login)
}
