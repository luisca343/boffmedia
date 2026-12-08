import { toast, type ToastAction, type ToastKind } from "@/components/smartrotom/behavior/toast";

/**
 * Furret's own toast durations. They live here and not in the shared bus,
 * whose 2.6s default belongs to the other SmartRotom apps: a toast carrying an
 * action needs time to be reached, so it stays 9s; a plain one 4.6s.
 */
export const FT_TOAST_MS = { plain: 4600, action: 9000 } as const;

export function ftToast(
  msg: string,
  options: { kind?: ToastKind; action?: ToastAction } = {},
) {
  const { kind = "success", action } = options;
  toast(msg, kind, action ? FT_TOAST_MS.action : FT_TOAST_MS.plain, { action });
}
