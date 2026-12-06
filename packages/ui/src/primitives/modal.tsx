"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { cn } from "../cn"
import { useT } from "../i18n"
import { Icon } from "./icon"

export interface ModalProps {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  aside?: React.ReactNode
  footer?: React.ReactNode
  size?: "sm" | "lg"
  /** `center` (default) is the dialog; `end` is a side drawer glued to the right edge,
   *  full height, 30rem wide (`size` does not apply). Same focus trap, Escape and aria-modal. */
  placement?: "center" | "end"
  className?: string
  bodyClassName?: string
  children?: React.ReactNode
}

/** The side-drawer panel: square against the viewport edge (no cut corner), a
 *  single left rule, full dynamic-viewport height. */
export const MODAL_PANEL_END =
  "shadow-overlay flex flex-col h-dvh max-h-none w-[min(30rem,100vw)] max-w-none rounded-none bg-panel border-l border-solid border-line-2 outline-none"

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export function Modal({ open, onClose, title, aside, footer, size, placement, className, bodyClassName, children }: ModalProps) {
  const t = useT()
  const panelRef = React.useRef<HTMLDivElement>(null)
  const titleId = React.useId()
  const end = placement === "end"

  // Callers pass an inline arrow for onClose, so keeping it out of the effect deps
  // is what stops every parent re-render from re-running the effect and stealing focus.
  const onCloseRef = React.useRef(onClose)
  onCloseRef.current = onClose

  React.useEffect(() => {
    if (!open) return
    const prevFocus = document.activeElement as HTMLElement | null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    panelRef.current?.focus()

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        onCloseRef.current()
      } else if (e.key === "Tab") {
        const nodes = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE)
        if (!nodes?.length) return
        const first = nodes[0]
        const last = nodes[nodes.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      document.body.style.overflow = prevOverflow
      prevFocus?.focus?.()
    }
  }, [open])

  if (!open || typeof document === "undefined") return null

  // Portalled to <body>: an ancestor with `clip-path` (every `.cut-corner` Panel
  // and Card) both clips the overlay and becomes the containing block for its
  // `fixed` positioning, so an in-place modal renders trapped inside the card.
  return createPortal(
    // items-start + my-auto on the panel centers short modals but top-aligns tall ones;
    // place-items-center pushes a taller-than-viewport panel above the scroll origin, unreachable.
    <div
      className={
        end
          ? "fixed inset-0 z-modal flex justify-end items-stretch overflow-y-auto bg-[var(--scrim)] p-0 animate-fade motion-reduce:animate-none"
          : "fixed inset-0 z-modal flex justify-center items-start overflow-y-auto bg-[var(--scrim)] p-6 animate-fade motion-reduce:animate-none"
      }
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        tabIndex={-1}
        className={cn(
          end
            ? [MODAL_PANEL_END, "animate-[bm-drawer-in_0.26s_cubic-bezier(0.2,0.7,0.3,1)] motion-reduce:animate-none"]
            : [
                "shadow-overlay w-full my-auto flex flex-col max-h-[calc(100dvh-3rem)] bg-panel border border-solid border-line-2 outline-none cut-corner cut-corner-edge corner-16 [--cut-line:var(--line-2)]",
                "animate-[bm-modal-in_0.26s_cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:animate-none",
                size === "sm" ? "max-w-[27.5rem]" : size === "lg" ? "max-w-[47.5rem] min-[2240px]:max-w-[65rem]" : "max-w-[36.25rem]",
              ],
          className,
        )}
      >
        <header className="shrink-0 flex items-center gap-3 py-[0.875rem] pl-5 pr-[0.875rem] border-b border-solid border-line">
          {title && (
            <h3 id={titleId} className="font-display text-16 font-bold not-italic uppercase leading-none tracking-display">
              {title}
            </h3>
          )}
          <span className="ml-auto flex items-center gap-2">
            {aside}
            <button
              type="button"
              aria-label={t("close")}
              onClick={onClose}
              className="grid place-items-center size-control-sm p-0 border-0 bg-transparent text-txt-dim cursor-pointer hover:text-txt transition-colors duration-fast ease-std focus-ring"
            >
              <Icon name="x" size={16} />
            </button>
          </span>
        </header>
        <div className={cn("min-h-0 overflow-y-auto p-5", bodyClassName)}>{children}</div>
        {footer && (
          <footer className="shrink-0 flex items-center justify-end gap-2.5 py-[0.875rem] px-5 border-t border-solid border-line">
            {footer}
          </footer>
        )}
      </div>
    </div>,
    document.body,
  )
}
