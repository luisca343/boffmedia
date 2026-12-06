"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, IconButton, CAPTION_11, type IconName } from "@boffmedia/ui"
import { useDismiss } from "@boffmedia/ui/hooks/use-dismiss"
import { NotificationPreferences } from "./NotificationPreferences"

// Lazy load preferences to avoid circular dependencies
function NotificationPreferencesLazy({ onClose }: { onClose?: () => void }) {
  return <NotificationPreferences onClose={onClose} />
}

export interface Notif {
  id: number
  icon: IconName
  tone: "accent" | "info" | "muted"
  text: string
  time: string
  read: boolean
}

const TONE_VAR: Record<Notif["tone"], string> = {
  accent: "var(--accent)",
  info: "var(--info)",
  muted: "var(--muted)",
}

export interface NotifMenuProps {
  /** Notifications to show. Defaults to the empty state; `NotifBell` passes real data, the showcase injects demo items. */
  initialItems?: Notif[]
  /** Optional persistence hooks — when provided, the local action is also sent to the API. */
  onMarkAllRead?: () => void
  onDismiss?: (id: number) => void
  onClear?: () => void
}

export function NotifMenu({ initialItems, onMarkAllRead, onDismiss, onClear }: NotifMenuProps) {
  const tNav = useTranslations("nav.v3")
  const [open, setOpen] = React.useState(false)
  const [tab, setTab] = React.useState<"notifications" | "preferences">("notifications")
  const [items, setItems] = React.useState<Notif[]>(initialItems ?? [])
  const rootRef = React.useRef<HTMLSpanElement>(null)
  const bellRef = React.useRef<HTMLButtonElement>(null)
  const unread = items.filter((n) => !n.read).length

  // Sync when the source list changes (e.g. NotifBell finishes fetching).
  React.useEffect(() => {
    setItems(initialItems ?? [])
  }, [initialItems])

  useDismiss(
    rootRef,
    (reason) => {
      setOpen(false)
      if (reason === "escape") bellRef.current?.focus()
    },
    open,
  )

  return (
    <span className="relative inline-flex" ref={rootRef}>
      <button
        ref={bellRef}
        type="button"
        aria-label={tNav("notifications")}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative inline-grid h-10 w-10 place-items-center border border-solid bg-panel transition-[color,border-color,background] duration-fast",
          "cut-tag cut-tag-edge",
          // The clip takes an outline with it; focus recolours the stroke instead.
          "focus-edge focus-visible:text-accent-bright",
          open
            ? "border-accent-line [--cut-line:var(--accent-line)] text-accent-bright"
            : "border-line [--cut-line:var(--line)] text-txt-muted hover:border-accent-line hover:[--cut-line:var(--accent-line)] hover:text-accent-bright",
        )}
      >
        <Icon name="bell" size={18} />
        {unread > 0 && (
          <span className="absolute -right-[0.3125rem] -top-[0.3125rem] grid h-[1.0625rem] min-w-[1.0625rem] place-items-center border-2 border-base bg-accent px-1 font-mono text-10 font-extrabold leading-none text-accent-ink cut cut-edge-slant slant-4 [--cut-w:2px] [--cut-line:var(--base)]">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={tNav("notifications")}
          className="cut-tag cut-tag-edge [--cut-line:var(--line-2)] chamfer-8 absolute right-0 top-[calc(100%_+_8px)] z-dropdown w-[21.25rem] border border-solid border-line-2 border-t-accent bg-panel shadow-raise animate-[bm-nd-pop_0.14s_ease-out] motion-reduce:animate-none"
        >
          <header className="border-b border-line px-[0.9375rem] pb-0 pt-[0.8125rem]">
            <div className="flex items-center justify-between mb-2">
              <b className="font-display text-13 font-bold uppercase leading-none tracking-display text-txt">
                {tNav("notifications")}
              </b>
              <IconButton
                name="settings"
                size="sm"
                variant="ghost"
                aria-label={tNav("notificationSettings")}
                aria-pressed={tab === "preferences"}
                onClick={() => setTab(tab === "notifications" ? "preferences" : "notifications")}
                className="-my-1 -mr-1.5"
              />
            </div>
            {tab === "notifications" && items.length > 0 && (
              <div className="flex gap-3 pb-[0.6875rem]">
                {unread > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setItems((a) => a.map((n) => ({ ...n, read: true })))
                      onMarkAllRead?.()
                    }}
                    className={cn(CAPTION_11, "inline-flex min-h-6 items-center text-txt-muted transition-colors duration-fast hover:text-accent focus-ring")}
                  >
                    {tNav("markRead")}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setItems([])
                    onClear?.()
                  }}
                  className={cn(CAPTION_11, "inline-flex min-h-6 items-center text-txt-muted transition-colors duration-fast hover:text-accent focus-ring")}
                >
                  {tNav("clear")}
                </button>
              </div>
            )}
          </header>

          {tab === "notifications" ? (
            items.length === 0 ? (
              <div className="flex flex-col items-center gap-2.5 px-4 py-[2.125rem] text-txt-dim">
                <Icon name="bell" size={26} />
                <span className="font-body text-13 font-medium leading-none">{tNav("noNotifications")}</span>
              </div>
            ) : (
              <div className="max-h-[17.5rem] overflow-y-auto">
                {items.map((n) => (
                  <div
                    key={n.id}
                    className={cn(
                      "group/notif flex items-start gap-[0.6875rem] border-b border-line px-[0.9375rem] py-3 transition-colors duration-fast hover:bg-panel-2",
                      n.read && "opacity-60",
                    )}
                  >
                    <span
                      className="mt-px grid h-[1.875rem] w-[1.875rem] shrink-0 place-items-center border border-solid cut-seal cut-seal-edge seal-4"
                      style={{
                        color: TONE_VAR[n.tone],
                        background: `color-mix(in srgb, ${TONE_VAR[n.tone]} 12%, transparent)`,
                        borderColor: `color-mix(in srgb, ${TONE_VAR[n.tone]} 26%, transparent)`,
                        "--cut-line": `color-mix(in srgb, ${TONE_VAR[n.tone]} 26%, transparent)`,
                      } as React.CSSProperties}
                    >
                      <Icon name={n.icon} size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-body text-13 leading-[1.4] text-txt">{n.text}</p>
                      <time className="mt-[3px] block font-mono text-11 font-medium leading-none tracking-display text-txt-dim">
                        {n.time}
                      </time>
                    </div>
                    <IconButton
                      name="x"
                      size="sm"
                      variant="ghost"
                      aria-label={tNav("delete")}
                      onClick={() => {
                        setItems((a) => a.filter((x) => x.id !== n.id))
                        onDismiss?.(n.id)
                      }}
                      className="-my-1 -mr-1.5 shrink-0 text-txt-dim opacity-0 transition-[color,opacity] duration-fast hover:text-bad focus-visible:opacity-100 group-hover/notif:opacity-100"
                    />
                  </div>
                ))}
              </div>
            )
          ) : (
            <NotificationPreferencesLazy onClose={() => setTab("notifications")} />
          )}
        </div>
      )}
    </span>
  )
}
