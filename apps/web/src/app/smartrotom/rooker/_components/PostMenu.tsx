"use client"

import { useEffect, useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Icon, toast } from "./ui"
import {
  useBlock,
  useDeletePost,
  useHeldInstitutions,
  useMe,
  useMute,
  usePinPost,
  useProfilePin,
  useRestorePost,
  useRookerUuid,
} from "../_hooks/queries"
import { useRequireSignIn } from "../_hooks/useRequireSignIn"
import { usePaneStore } from "../_stores/paneStore"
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
 * Quitar de lo alto pins it (the server re-checks the role for both). On another player's trino
 * there is also Denunciar (the report pane), Silenciar and Bloquear (a guest gets the sign-in
 * toast). An institution's trino can be reported but never muted or blocked: the official voice
 * is not something a reader can switch off. On the reader's own trino, Fijar en tu perfil / Quitar
 * de tu perfil pins it to the top of their profile (one at a time; the server refuses a reply).
 * Nothing is listed that does not work.
 */
export function PostMenu({
  postId,
  authorUuid,
  authorName = "",
  institution = null,
  pinned = false,
  isReply = false,
  className,
}: {
  postId: number
  /** The trino's author: the delete entry shows only when it is the signed-in reader. */
  authorUuid: string
  /** How the author is called in the safety entries and toasts. */
  authorName?: string
  /** The institution that authored the trino, when it is an official account's. */
  institution?: RookerInstitution | null
  /** Whether the trino is pinned at the top of the nido right now. */
  pinned?: boolean
  /** A reply: it is never listed under Trinos on the profile, so it cannot be pinned there. */
  isReply?: boolean
  className?: string
}) {
  const t = useTranslations("rooker")
  const uuid = useRookerUuid()
  const del = useDeletePost()
  const restore = useRestorePost()
  const pin = usePinPost()
  const profilePin = useProfilePin()
  const { data: me } = useMe()
  const held = useHeldInstitutions()
  const requireSignIn = useRequireSignIn()
  const openReport = usePaneStore((s) => s.openReport)
  const mute = useMute()
  const block = useBlock()
  const own = uuid != null && uuid === authorUuid
  // Safety entries are for another player's trino; a guest sees them and gets the sign-in toast.
  const safety = !own
  const canRelate = safety && institution == null
  const canPin = institution != null && held.includes(institution)
  // Nobody signs in as an institution, so its staff manage its trinos (owner 2026-12-14).
  const canDelete = own || canPin
  const canProfilePin = own && !isReply
  const profilePinned = own && me?.pinnedPostId === postId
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
      const entries = 1 + (safety ? 1 : 0) + (canRelate ? 2 : 0) + (canPin ? 1 : 0) + (canProfilePin ? 1 : 0) + (canDelete ? 1 : 0)
      setUp(room != null && trigger.current.getBoundingClientRect().bottom + entries * 48 > room)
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

  const report = () => {
    setOpen(false)
    if (!requireSignIn("report")) return
    openReport({ postId, authorUuid, authorName })
  }

  const relate = (kind: "mute" | "block") => {
    setOpen(false)
    if (!requireSignIn(kind)) return
    void (kind === "mute" ? mute : block).apply({ uuid: authorUuid, name: authorName })
  }

  const togglePin = () => {
    setOpen(false)
    pin.mutateAsync(postId).then(
      (post) => toast(post.pinned ? t("toast.pinned") : t("toast.unpinned")),
      () => toast(t("toast.pinFailed"), "error"),
    )
  }

  const toggleProfilePin = () => {
    setOpen(false)
    profilePin.mutateAsync(postId).then(
      (res) => toast(res.pinnedPostId === postId ? t("toast.profilePinned") : t("toast.profileUnpinned")),
      () => toast(t("toast.profilePinFailed"), "error"),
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
    // Open, the wrapper rises above the card's other z-10 layers (links, action row) and the
    // next cards' menus: the panel's own z-20 only counts inside this wrapper's layer.
    <span ref={wrap} className={cn("relative inline-flex", className, open && "z-30")}>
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
          {canProfilePin && (
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation()
                toggleProfilePin()
              }}
              className="flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.875rem] font-semibold text-rk-fg transition-colors hover:bg-rk-raised"
            >
              <Icon name="pin" size={18} />
              {profilePinned ? t("post.menu.unpinProfile") : t("post.menu.pinProfile")}
            </button>
          )}
          {safety && (
            <button
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation()
                report()
              }}
              className="flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.875rem] font-semibold text-rk-fg transition-colors hover:bg-rk-raised"
            >
              <Icon name="flag" size={18} />
              {t("post.menu.report")}
            </button>
          )}
          {canRelate && (
            <>
              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation()
                  relate("mute")
                }}
                className="flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.875rem] font-semibold text-rk-fg transition-colors hover:bg-rk-raised"
              >
                <Icon name="ban" size={18} />
                {t("post.menu.mute", { name: authorName })}
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={(e) => {
                  e.stopPropagation()
                  relate("block")
                }}
                className="flex min-h-[2.375rem] w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-[0.875rem] font-semibold text-rk-bad-ink transition-colors hover:bg-rk-raised"
              >
                <Icon name="shield" size={18} />
                {t("post.menu.block", { name: authorName })}
              </button>
            </>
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
