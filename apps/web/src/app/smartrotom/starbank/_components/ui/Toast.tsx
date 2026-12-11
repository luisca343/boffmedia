"use client";

import { toast, useToasts } from "@/components/smartrotom/behavior/toast";
import { Ico, type IconName } from "./icons";

export { toast };

const KIND_ICON: Record<string, IconName> = {
  success: "check",
  error: "alert",
  warn: "alert",
  info: "info",
};

/**
 * Only one message was ever shown at once (a later `show()` replaced the current one
 * rather than queuing beside it), so this renders just the tail of the shared queue.
 * Colours come from the themed toast pair, so it stays readable in light and dark.
 */
export function ToastHost() {
  const toasts = useToasts();
  const t = toasts[toasts.length - 1];
  if (!t) return null;
  return (
    <div
      role={t.kind === "error" ? "alert" : "status"}
      className="fixed bottom-4 left-1/2 z-[70] flex -translate-x-1/2 animate-in items-center gap-2.5 rounded-sb-md bg-sb-toast-bg px-4 py-2.5 text-[0.8125rem] text-sb-toast-fg shadow-sb-3 slide-in-from-bottom-2 fade-in animate-duration-200 motion-reduce:animate-none"
    >
      <Ico name={KIND_ICON[t.kind] ?? "check"} size={14} /> {t.msg}
    </div>
  );
}
