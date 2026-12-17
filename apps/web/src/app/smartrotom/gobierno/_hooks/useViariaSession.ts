"use client"

import { useCallback, useEffect, useState } from "react"

const PREFIX = "gb.viaria."

/**
 * Keeps one view's state for the session of this tab: selection, trip pair, filters, layer and viewport. It is read
 * after mount, so the server and the first client render agree, and it is written on every change. Storage that is
 * unavailable or holds a broken value falls back to `initial`: the view starts clean, it never fails.
 */
export function useViariaSession<T extends object>(name: string, initial: T): [T, (next: T | ((current: T) => T)) => void] {
  const key = PREFIX + name
  const [value, setValue] = useState<T>(initial)

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(key)
      if (raw) setValue({ ...initial, ...(JSON.parse(raw) as Partial<T>) })
    } catch {
      /* unreadable storage: keep the initial state */
    }
    // The initial value is the view's own constant; only the key decides what is read.
  }, [key])

  const set = useCallback(
    (next: T | ((current: T) => T)) => {
      setValue((current) => {
        const resolved = typeof next === "function" ? next(current) : next
        try {
          window.sessionStorage.setItem(key, JSON.stringify(resolved))
        } catch {
          /* storage full or disabled: the state still lives in memory */
        }
        return resolved
      })
    },
    [key],
  )

  return [value, set]
}
