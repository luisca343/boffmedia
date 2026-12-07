"use client"

import { useEffect, useState } from "react"
import {
  DEFAULT_TOAST_MS,
  subscribeToasts,
  type ToastMessage,
} from "@/components/smartrotom/behavior/media/undoToastBus"
import { TextButton } from "./TextLink"

/**
 * The one toast region of MewTwitch (mount once, in TwitchShell): a `role=status`
 * Panel-look line that leaves after 6 s and holds its clock while hovered or
 * focused. MewTwitch uses it for failures in words (a follow that did not go
 * through); the action slot is there for the same contract as MewTube's.
 */
export function Toast() {
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [held, setHeld] = useState(false)

  useEffect(
    () =>
      subscribeToasts((next) => {
        setHeld(false)
        setToast(next)
      }),
    [],
  )

  useEffect(() => {
    if (!toast || held) return
    const id = setTimeout(() => setToast(null), toast.timeoutMs ?? DEFAULT_TOAST_MS)
    return () => clearTimeout(id)
  }, [toast, held])

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-mtw-gutter mtw-short:bottom-3"
    >
      {toast && (
        <div
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className="pointer-events-auto box-border flex max-w-[min(480px,100%)] items-center gap-4 border border-mtw-line-2 border-t-mtw-tally border-t-mtw-pending bg-mtw-surface py-2 pl-4 pr-3 font-mtw text-mtw-meta text-mtw-ink"
        >
          <span>{toast.message}</span>
          {toast.action && (
            <TextButton
              onClick={() => {
                toast.action?.run()
                setToast(null)
              }}
              className="font-semibold text-mtw-pick-soft"
            >
              {toast.action.label}
            </TextButton>
          )}
        </div>
      )}
    </div>
  )
}
