"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, toast } from "./ui"
import { useDeletePost, useHeldInstitutions, usePinPost, useRestorePost, useRookerUuid } from "../_hooks/queries"
import type { RookerInstitution } from "../_types"

/**
 * The "···" menu on a trino. It is positioned `absolute` inside the card's own box (no
 * portal), so it stays inside the Rooker root, themed and clipped by it: it opens
 * downward, or upward when the room below inside the root would cut it off.
 *
 * Copiar enlace copies the canonical share link (`/smartrotom/rooker/trino/<id>`, the route
 * that opens the thread in the pane). On the reader's own trino, and on a trino of an
 * institution the reader's roles speak for, there is also Eliminar trino: the trino leaves the
 * lists at once and a toast offers Deshacer. On that institution's trinos, Fijar en el nido /
 * Quitar de lo alto pins it (the server re-checks the role for both). Later slices add their entries here; nothing is listed that does
 * not work.
 */
export function PostMenu({
  postId,
  authorUuid,
  institution = null,
  pinned = false,
  className,
}: {
  postId: number
  /** The trino's author: the delete entry shows only when it is the signed-in reader. */
  authorUuid: string
  /** The institution that authored the trino, when it is an official account's. */
  institution?: RookerInstitution | null
  /** Whether the trino is pinned at the top of the nido right now. */
  pinned?: boolean
  className?: string
}) {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  const del = useDeletePost()
  const restore = useRestorePost()
  const pin = usePinPost()
  const held = useHeldInstitutions()
  const own = uuid != null && uuid === authorUuid
  const canPin = institution != null && held.includes(institution)
  // Nobody signs in as an institution, so its staff manage its trinos (owner 2026-12-14).
  const canDelete = own || canPin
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
      setUp(room != null && trigger.current.getBoundingClientRect().bottom + (canPin ? (canDelete ? 192 : 144) : 96) > room)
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

  const togglePin = () => {
    setOpen(false)
    pin.mutateAsync(postId).then(
      (post) => toast(post.pinned ? t("toast.pinned") : t("toast.unpinned")),
      () => toast(t("toast.pinFailed"), "error"),
    )
  }

  // `mutateAsync` and promise handlers, not per-call callbacks: the delete removes this very
  // card (and so this menu) from the page, and callbacks of an unmounted component never run.
  const remove = () => {
    setOpen(false)
    del.mutateAsync(postId).then(
      () =>
        toast(t("toast.deleted"), "success", 7000, {
          action: {
            label: t("toast.undo"),
            onAction: () => {
              restore.mutateAsync(postId).then(
                () => toast(t("toast.restored")),
                () => toast(t("toast.restoreFailed"), "error"),
              )
            },
          },
        }),
      () => toast(t("toast.deleteFailed"), "error"),
    )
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
          {canPin && (
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation()
                togglePin()
              }}
              className="flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.875rem] font-semibold text-rk-fg transition-colors hover:bg-rk-raised"
            >
              <Icon name="pin" size={18} />
              {pinned ? t("post.menu.unpin") : t("post.menu.pin")}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation()
                remove()
              }}
              className="flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.875rem] font-semibold text-rk-bad-ink transition-colors hover:bg-rk-raised"
            >
              <Icon name="trash" size={18} />
              {t("post.menu.delete")}
            </button>
          )}
        </div>
      )}
    </span>
  )
}
