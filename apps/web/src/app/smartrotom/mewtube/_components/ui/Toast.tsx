"use client"

import { useEffect, useState } from "react"
import {
  DEFAULT_TOAST_MS,
  subscribeToasts,
  type ToastMessage,
} from "@/components/smartrotom/behavior/media/undoToastBus"
import { TextButton } from "./TextLink"

/**
 * The one toast region of MewTube (mount it once, in TubeShell). A `role=status`
 * line on the raised tone, radius 14, with an optional "Deshacer" text button.
 * It leaves after 6 s, and the clock is held while the pointer is over it or
 * focus is inside it, so the button can always be reached. The region itself
 * stays mounted so a screen reader announces each message as it arrives.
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
      className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-mtb-gutter mtb-short:bottom-3"
    >
      {toast && (
        <div
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={() => setHeld(false)}
          className="pointer-events-auto flex max-w-[min(480px,100%)] items-center gap-4 rounded-mtb-xl border border-mtb-line-2 bg-mtb-raised py-2 pl-4 pr-3 font-mtb text-mtb-meta text-mtb-ink"
        >
          <span>{toast.message}</span>
          {toast.action && (
            <TextButton
              onClick={() => {
                toast.action?.run()
                setToast(null)
              }}
              className="font-semibold text-mtb-accent-text"
            >
              {toast.action.label}
            </TextButton>
          )}
        </div>
      )}
    </div>
  )
}
