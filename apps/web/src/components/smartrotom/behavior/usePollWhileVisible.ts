'use client'

import { useEffect, useRef } from 'react'

/**
 * Calls `tick` every `intervalMs` while `enabled`, and only while the document is visible.
 * A tab coming back to the foreground triggers one immediate tick. Overlap control is the
 * caller's job (the tick itself keeps an in-flight flag), so a slow query never stacks.
 */
export function usePollWhileVisible(tick: () => void, intervalMs: number, enabled: boolean): void {
  const tickRef = useRef(tick)
  tickRef.current = tick

  useEffect(() => {
    if (!enabled) return
    const run = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') tickRef.current()
    }
    const id = setInterval(run, intervalMs)
    document.addEventListener('visibilitychange', run)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', run)
    }
  }, [enabled, intervalMs])
}
