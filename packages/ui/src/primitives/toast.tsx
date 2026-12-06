"use client"

import * as React from "react"
import { cn } from "../cn"
import { useT } from "../i18n"
import { Icon, type IconName } from "./icon"
import { LeadBar } from "./marks"
import { TONE_STYLE, toneIcon, type Tone } from "./tone"

export interface ToastOptions {
  title?: React.ReactNode
  msg?: React.ReactNode
  tone?: Tone
  duration?: number
  icon?: IconName
  action?: { label: React.ReactNode; onClick?: () => void }
}

interface ToastItem extends ToastOptions {
  id: number
}

// Imperative entry point — dispatch from anywhere; mount <ToastStack/> once
// (done in `(boffmedia)/layout.tsx`).
export function toast(opts: ToastOptions | string) {
  const detail = typeof opts === "string" ? { msg: opts } : opts || {}
  window.dispatchEvent(new CustomEvent("bm:toast", { detail }))
}

type ToneOptions = Omit<ToastOptions, "msg" | "tone">
const withTone = (tone: Tone) => (msg: React.ReactNode, opts?: ToneOptions) =>
  toast({ ...opts, msg, tone })

toast.success = withTone("ok")
toast.error = withTone("bad")
toast.warn = withTone("warn")
toast.info = withTone("info")

export function ToastStack() {
  const tr = useT()
  const [items, setItems] = React.useState<ToastItem[]>([])
  const seq = React.useRef(0)
  const remove = (id: number) => setItems((a) => a.filter((t) => t.id !== id))

  React.useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent<ToastOptions>).detail || {}
      const id = ++seq.current
      const t: ToastItem = { id, tone: "info", duration: 4200, ...detail }
      setItems((a) => a.concat([t]).slice(-4))
      if (t.duration && t.duration > 0) setTimeout(() => remove(id), t.duration)
    }
    window.addEventListener("bm:toast", onToast)
    return () => window.removeEventListener("bm:toast", onToast)
  }, [])

  return (
    <div
      role="region"
      aria-label={tr("notifications")}
      aria-live="polite"
      className="fixed right-[1.375rem] bottom-[1.375rem] z-toast flex flex-col gap-[0.625rem] max-w-[min(23.75rem,calc(100vw_-_2.75rem))] pointer-events-none"
    >
      {items.map((t) => {
        const tone = t.tone || "info"
        return (
          <div
            key={t.id}
            role="status"
            className={cn(
              "pointer-events-auto relative flex items-start gap-3 py-3 pr-[0.875rem] pl-[1.125rem] shadow-raise",
              "cut-frame cut-frame-tag chamfer-8 [--cut-line:var(--line-2)] [--cut-fill:var(--panel-2)]",
              "animate-[bm-toast-in_0.22s_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none",
            )}
          >
            <LeadBar tone={tone} />
            <span className={cn("flex-none grid place-items-center mt-px", TONE_STYLE[tone].fg)}>
              <Icon name={t.icon || toneIcon[tone]} size={16} />
            </span>
            <div className="flex-1 flex flex-col gap-[2px] min-w-0">
              {t.title && <b className="font-body text-15 font-semibold leading-[1.3] text-txt">{t.title}</b>}
              {t.msg && <span className="font-body text-14 leading-[1.45] text-txt-soft">{t.msg}</span>}
            </div>
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  t.action?.onClick?.()
                  remove(t.id)
                }}
                className="flex-none self-start min-h-6 px-1 border-0 bg-transparent font-mono text-11 font-bold leading-none uppercase tracking-caps text-accent cursor-pointer hover:text-accent-bright focus-ring"
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              aria-label={tr("dismiss")}
              onClick={() => remove(t.id)}
              className="flex-none size-6 grid place-items-center p-0 border-0 bg-transparent text-txt-muted cursor-pointer hover:text-txt transition-colors focus-ring"
            >
              <Icon name="x" size={14} />
            </button>
          </div>
        )
      })}
    </div>
  )
}
