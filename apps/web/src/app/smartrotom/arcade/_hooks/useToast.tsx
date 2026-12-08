"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Toast } from "../_components/ui"

const DISMISS_MS = 2500

interface ToastContext {
  /** Replaces whatever is on screen with `message` for about 2.5 seconds. */
  show: (message: string) => void
}

const Ctx = createContext<ToastContext>({ show: () => {} })

/** Mounted once by `ArcadeShell`, inside `.ar-app`, so `--ar-tabbar-h` resolves. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const seq = useRef(0)

  const show = useCallback((message: string) => {
    window.clearTimeout(timer.current)
    seq.current += 1
    setToast({ id: seq.current, message })
    timer.current = window.setTimeout(() => setToast(null), DISMISS_MS)
  }, [])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const value = useMemo(() => ({ show }), [show])
  return (
    <Ctx.Provider value={value}>
      {children}
      <Toast message={toast?.message ?? null} id={toast?.id} />
    </Ctx.Provider>
  )
}

export const useToast = () => useContext(Ctx)
