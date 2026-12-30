'use client'

import { ReactNode, useEffect, useState } from 'react'
import { useIsMinecraft } from './useIsMinecraft'

export interface InGameOnlyProps {
  /** The component to render only in-game. */
  children: ReactNode
  /** What a browser gets instead: the app's own screen, or `GameNotice` for an app without one. */
  outside: ReactNode
}

/**
 * Gate for surfaces that require Minecraft (MCEF).
 *
 * Inside Minecraft, renders children normally. Outside it, renders `outside`, which says why the
 * app needs the game and how to get there.
 *
 * Use for surfaces that genuinely cannot work outside the game (camera, claiming items, etc).
 * For surfaces that can degrade, manage the detection yourself and fallback gracefully.
 */
export function InGameOnly({ children, outside }: InGameOnlyProps) {
  const inMinecraft = useIsMinecraft()
  // The game is only known after mount. Until then nothing is drawn, so a player never sees the
  // browser's screen flash by before the app opens.
  const [checked, setChecked] = useState(false)
  useEffect(() => setChecked(true), [])

  if (inMinecraft) return children
  return checked ? outside : null
}
