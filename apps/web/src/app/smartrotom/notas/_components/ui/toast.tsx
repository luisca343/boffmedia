"use client";

import { dismissToast, toast, useToasts, type ToastKind } from "@/components/smartrotom/behavior/toast";

export { toast };
export type { ToastKind };

// `.toast`: ink on paper, centred at the bottom (above the tab bar at m-phone). Kind shows as a
// glyph shape, not only a colour, and the live region stays mounted so announcements are read.
const MARK: Record<ToastKind, string> = {
  success: "✓",
  info: "i",
  warn: "!",
  error: "×",
};

export function ToastHost() {
  const list = useToasts();
  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-[22px] left-1/2 z-[200] flex max-w-[calc(100%-24px)] -translate-x-1/2 flex-col items-center gap-2 m-phone:bottom-[72px]"
    >
      {list.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex animate-nt-pop motion-reduce:animate-none items-center gap-3 rounded-xl bg-nt-ink py-2.5 pl-4 pr-3 text-[13.5px] font-semibold text-nt-paper shadow-[var(--nt-shadow)]"
        >
          <span aria-hidden="true" className="w-3 flex-none text-center font-nt-mono text-xs font-bold">
            {MARK[t.kind]}
          </span>
          <span>{t.msg}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action?.onAction();
                dismissToast(t.id);
              }}
              className="min-h-6 rounded-md px-2 font-bold text-nt-mk hover:bg-nt-paper/10 [[data-theme=dark]_&]:text-nt-paper [[data-theme=dark]_&]:underline"
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
