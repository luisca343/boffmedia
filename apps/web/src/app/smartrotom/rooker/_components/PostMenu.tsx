"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, toast } from "./ui"

/**
 * The "···" menu on a trino. It is positioned `absolute` inside the card's own box (no
 * portal), so it stays inside the Rooker root, themed and clipped by it: it opens
 * downward, or upward when the room below inside the root would cut it off.
 *
 * The one entry today is Copiar enlace, which copies the canonical share link
 * (`/smartrotom/rooker/trino/<id>`, the route that opens the thread in the pane). Later
 * slices add their entries here; nothing is listed that does not work.
 */
export function PostMenu({ postId, className }: { postId: number; className?: string }) {
  const t = useTranslations("rooker")
  const [open, setOpen] = useState(false)
  const [up, setUp] = useState(false)
  const wrap = useRef<HTMLSpanElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const first = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    first.current?.focus()
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      setOpen(false)
      trigger.current?.focus()
    }
    document.addEventListener("pointerdown", onDown)
    // Capture phase: Escape closes the menu before the shell's own Escape (close the pane).
    document.addEventListener("keydown", onKey, true)
    return () => {
      document.removeEventListener("pointerdown", onDown)
      document.removeEventListener("keydown", onKey, true)
    }
  }, [open])

  const toggle = () => {
    if (!open && trigger.current) {
      const room = trigger.current.closest(".rk-app")?.getBoundingClientRect().bottom
      setUp(room != null && trigger.current.getBoundingClientRect().bottom + 96 > room)
    }
    setOpen((v) => !v)
  }

  const copy = async () => {
    setOpen(false)
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/smartrotom/rooker/trino/${postId}`)
      toast(t("toast.linkCopied"))
    } catch {
      toast(t("toast.linkCopyFailed"), "error")
    }
  }

  return (
    <span ref={wrap} className={cn("relative inline-flex", className)}>
      <button
        ref={trigger}
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          toggle()
        }}
        aria-label={t("post.menu.label")}
        aria-haspopup="menu"
        aria-expanded={open}
        className="-my-1 grid h-8 w-8 flex-none place-items-center rounded-[0.5625rem] text-rk-fg-muted transition-colors hover:bg-rk-elevated hover:text-rk-fg rkq-phone:h-11 rkq-phone:w-11"
      >
        <Icon name="more" size={18} />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={t("post.menu.label")}
          className={cn(
            "absolute right-0 z-20 min-w-[14.375rem] animate-[rk-fadeup_.14s_ease-out] rounded-[0.8125rem] border border-rk-line-strong bg-rk-elevated p-1.5",
            "shadow-[0_14px_36px_rgb(0_0_0/.42)] motion-reduce:animate-none",
            up ? "bottom-full mb-1" : "top-full mt-1",
          )}
        >
          <button
            ref={first}
            type="button"
            role="menuitem"
            onClick={(e) => {
              e.stopPropagation()
              void copy()
            }}
            className="flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.875rem] font-semibold text-rk-fg transition-colors hover:bg-rk-raised"
          >
            <Icon name="copy" size={18} />
            {t("post.menu.copyLink")}
          </button>
        </div>
      )}
    </span>
  )
}
