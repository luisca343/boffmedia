export interface ArToastProps {
  /** The one message on screen. `null` keeps the live region mounted but empty. */
  message: string | null
  /** Changes per message, so a repeated text still re-announces and re-pops. */
  id?: number
}

/**
 * The arcade's toast: one short message, no actions. The live region is always
 * mounted — a region added together with its text is often not announced — and
 * only its content comes and goes. On phone it floats above the tab bar (and
 * the collapsed delivery bar over it); from 640px the nav is a side rail, so
 * it drops to the top where the delivery tray never is.
 */
export function Toast({ message, id }: ArToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--ar-tabbar-h)+4.75rem)] z-[60] flex justify-center px-3 sm:bottom-auto sm:top-5"
    >
      {message && (
        <p
          key={id}
          className="max-w-[26rem] rounded-xl border border-ar-cyan/45 bg-[#0b0526] px-4 py-2.5 text-center font-ar text-[0.8125rem] font-semibold text-ar-ink shadow-[0_8px_30px_-6px_rgb(var(--ar-cyan)/.4)] motion-reduce:animate-none animate-ar-pop"
        >
          {message}
        </p>
      )}
    </div>
  )
}
