export interface ArToastProps {
  /** The one message on screen. `null` keeps the live region mounted but empty. */
  message: string | null
  /** Changes per message, so a repeated text still re-announces and re-pops. */
  id?: number
}

/**
 * The arcade's toast: one short message on a cream plaque, no actions. The live region
 * is always mounted (a region added together with its text is often not announced) and
 * only its content comes and goes. It floats above the bottom bar, and on a phone under the header so it never covers the tray.
 */
export function Toast({ message, id }: ArToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--ar-tabbar-h)+1.5rem)] z-[60] flex justify-center px-3 arq-699:bottom-auto arq-699:top-24"
    >
      {message && (
        <p
          key={id}
          className="max-w-[90%] animate-ar-pop rounded-lg border-2 border-[#0c0504] bg-ar-tile px-[18px] py-3 text-center font-ar text-[15px] font-bold text-[#2a1512] motion-reduce:animate-none"
        >
          {message}
        </p>
      )}
    </div>
  )
}
