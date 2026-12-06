"use client"

import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { CAPTION_11 } from "./caption"
import { Icon } from "./icon"
import { toast } from "./toast"

/** How long the "copied" state stays before the button resets. */
export const COPY_CONFIRM_MS = 1600

/** Write text to the clipboard. Prefers the async Clipboard API; falls back to
 *  a hidden textarea and `execCommand("copy")` where it is missing (embedded
 *  webviews, insecure origins). Rejects when neither is possible. This is the
 *  only place in the package that names `navigator.clipboard`. */
export async function copyToClipboard(
  value: string,
  clipboard: Pick<Clipboard, "writeText"> | null | undefined = typeof navigator !== "undefined"
    ? navigator.clipboard
    : undefined,
): Promise<void> {
  if (clipboard && typeof clipboard.writeText === "function") {
    await clipboard.writeText(value)
    return
  }
  if (typeof document === "undefined") throw new Error("Clipboard unavailable")
  const area = document.createElement("textarea")
  area.value = value
  area.setAttribute("readonly", "")
  area.style.position = "fixed"
  area.style.opacity = "0"
  document.body.appendChild(area)
  area.select()
  try {
    if (!document.execCommand("copy")) throw new Error("Clipboard unavailable")
  } finally {
    document.body.removeChild(area)
  }
}

export type CopyButtonSize = "sm" | "md"

export interface CopyButtonProps {
  /** The text to copy, or a function that produces it at press time. */
  text: string | (() => string)
  /** Visible label. Defaults to the translated "Copy". */
  label?: React.ReactNode
  /** Visible label while confirmed. Defaults to the translated "Copied". */
  copiedLabel?: React.ReactNode
  /** Overrides the accessible name. Must contain the visible label word. */
  "aria-label"?: string
  size?: CopyButtonSize
  onCopy?: () => void
  /** Defaults to a translated error toast. */
  onError?: (error: unknown) => void
  className?: string
}

/** Copy, then report: true on success. A rejection goes to `onError` when given,
 *  otherwise to `fallback` (the translated error toast). */
export async function copyOrReport(
  text: string,
  onError: ((error: unknown) => void) | undefined,
  fallback: () => void,
  clipboard?: Pick<Clipboard, "writeText"> | null,
): Promise<boolean> {
  try {
    await (clipboard === undefined ? copyToClipboard(text) : copyToClipboard(text, clipboard))
    return true
  } catch (error) {
    if (onError) onError(error)
    else fallback()
    return false
  }
}

/** The default failure feedback: a translated error toast. */
export function copyFailedToast(t: (key: string) => string) {
  toast({ title: t("copyFailed"), tone: "bad" })
}

const SIZE: Record<CopyButtonSize, string> = {
  sm: "h-6 px-2",
  md: "h-control-sm px-[0.625rem]",
}

/** The one copy control: caption label, chamfered frame, 24px minimum hit area,
 *  and a polite live region that announces the confirmation. */
export function CopyButton({
  text,
  label,
  copiedLabel,
  "aria-label": ariaLabel,
  size = "sm",
  onCopy,
  onError,
  className,
}: CopyButtonProps) {
  const t = useT()
  const [ok, setOk] = React.useState(false)
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current)
    },
    [],
  )

  const press = async () => {
    const copied = await copyOrReport(typeof text === "function" ? text() : text, onError, () => copyFailedToast(t))
    if (!copied) return
    onCopy?.()
    setOk(true)
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = null
      setOk(false)
    }, COPY_CONFIRM_MS)
  }

  const copiedText = typeof copiedLabel === "string" ? copiedLabel : t("copied")
  const iconSize = size === "sm" ? 12 : 14

  return (
    <>
      <button
        type="button"
        onClick={press}
        aria-label={ariaLabel}
        className={cn(
          "inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer select-none",
          CAPTION_11,
          "cut-frame cut-frame-tag chamfer-8 [--cut-w:1px] [--cut-fill:var(--panel)]",
          SIZE[size],
          "transition-[color] duration-fast ease-std after:transition-[background] after:duration-fast after:ease-std focus-cut",
          ok
            ? "text-ok [--cut-line:color-mix(in_srgb,var(--ok)_50%,var(--panel))]"
            : "text-txt-muted [--cut-line:var(--line-2)] hover:text-txt hover:[--cut-line:var(--muted)]",
          className,
        )}
      >
        <Icon name={ok ? "check" : "copy"} size={iconSize} />
        {ok ? (copiedLabel ?? t("copied")) : (label ?? t("copy"))}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {ok ? copiedText : ""}
      </span>
    </>
  )
}
