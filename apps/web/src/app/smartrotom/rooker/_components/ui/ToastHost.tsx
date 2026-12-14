"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import { dismissToast, toast, useToasts } from "@/components/smartrotom/behavior/toast"
import { cn } from "@/lib/utils"

export { toast }

// A Modal's scrim is portalled to the document body and stacks above the whole scope
// root, so a toast raised while one is open would sit underneath it. While any Modal is
// open the root's host steps aside and the Modal shows its own, floating one above its
// scrim (`<ToastHost floating />`).
let modalsOpen = 0
const modalListeners = new Set<() => void>()
const notifyModals = () => modalListeners.forEach((l) => l())

/** Called by `Modal` while it is mounted. */
export function useHoldToasts() {
  useEffect(() => {
    modalsOpen += 1
    notifyModals()
    return () => {
      modalsOpen -= 1
      notifyModals()
    }
  }, [])
}

function useModalOpen() {
  return useSyncExternalStore(
    (cb) => {
      modalListeners.add(cb)
      return () => modalListeners.delete(cb)
    },
    () => modalsOpen > 0,
    () => false,
  )
}

/**
 * The toast that confirms an action — "Trino publicado", with at most one button
 * (Deshacer, Ver guardados).
 *
 * Only the most recent toast ever shows at once (a later one replaces it rather than
 * queuing beside it), so this only renders the tail of the shared queue.
 *
 * It is NOT portalled: the layout mounts it inside the scope root, so it is positioned
 * (`absolute`) against Rooker's own box, above the phone tab bar and clear of the pane,
 * instead of against the browser window. The one exception is the `floating` copy a
 * Modal renders above its own scrim (see `useHoldToasts`).
 */
export function ToastHost({ floating = false }: { floating?: boolean }) {
  const toasts = useToasts()
  const modalOpen = useModalOpen()
  const message = toasts[toasts.length - 1]
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])
  if (!mounted || !message) return null
  if (!floating && modalOpen) return null

  return (
    <div
      // Polite, not assertive: a confirmation must not interrupt a screen reader
      // mid-sentence.
      role="status"
      aria-live="polite"
      className={cn(
        floating ? "fixed inset-x-0 bottom-6 z-[210]" : "absolute inset-x-0 bottom-[1.375rem] z-[60]",
        "mx-auto flex min-h-[2.875rem] w-fit max-w-[calc(100%-1.5rem)] animate-rk-fadeup items-center gap-3 whitespace-nowrap",
        "rounded-[0.875rem] bg-rk-fg py-1.5 pl-4 pr-2 text-[0.875rem] font-semibold text-rk-bg",
        "shadow-[0_12px_32px_rgb(0_0_0/.4)] motion-reduce:animate-none",
        !floating && "rkq-sheet:bottom-3 rkq-phone:bottom-[4.75rem]",
      )}
    >
      <span className="min-w-0 truncate">{message.msg}</span>
      {message.action && (
        <button
          type="button"
          onClick={() => {
            message.action?.onAction()
            dismissToast(message.id)
          }}
          className="h-[2.125rem] flex-none rounded-[0.5625rem] px-3 font-extrabold underline underline-offset-[3px]"
        >
          {message.action.label}
        </button>
      )}
    </div>
  )
}
