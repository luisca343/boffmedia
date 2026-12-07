/**
 * The tiny store behind the kits' toasts (plan S-76). Anything that changes
 * something the user can take back (a follow, a saved video) calls `showToast`;
 * the one Toast host mounted in the app shell subscribes and draws it. It is
 * not React state on purpose: the callers are mutation callbacks and hooks that
 * live far from the shell. Only the latest subscriber receives messages, so a
 * remounted shell takes over without a second host drawing the same toast.
 */

export interface ToastMessage {
  /** Already translated, sentence case. */
  message: string
  /** An optional take-back button: its label (translated) and what it does. */
  action?: { label: string; run: () => void }
  /** How long it stays, in ms. Defaults to 6 s. */
  timeoutMs?: number
}

export const DEFAULT_TOAST_MS = 6000

type Listener = (toast: ToastMessage) => void

let listener: Listener | null = null

/** Becomes the one receiver. Returns the unsubscribe, which only clears this subscriber. */
export function subscribeToasts(next: Listener): () => void {
  listener = next
  return () => {
    if (listener === next) listener = null
  }
}

/** Sends a toast to the host; with no host mounted it is dropped. */
export function showToast(toast: ToastMessage): void {
  listener?.({ timeoutMs: DEFAULT_TOAST_MS, ...toast })
}
