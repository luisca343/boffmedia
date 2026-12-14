"use client"

import type { ReactNode } from "react"
import { createPortal } from "react-dom"
import { cn } from "@/lib/utils"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { RK_SCOPE, ThemedLayer } from "./ThemedLayer"
import { ToastHost, useHoldToasts } from "./ToastHost"

/**
 * The shell of the overlays that must leave the scope root (the profile editor, and
 * anything that has to cover the whole Rotom window).
 *
 * A skin over the shared `ModalShell`: portal, Escape, scrim dismiss, scroll lock,
 * focus trap/restore and dialog semantics all come from there. The portal lands outside
 * the scope root, and the shared layer only knows light/dark, so the visible panel sits
 * inside Rooker's own `ThemedLayer`, which carries the reader's style, ink and density.
 */
export interface ModalProps {
  open: boolean
  onClose: () => void
  label: string
  children: ReactNode
  className?: string
}

export function Modal({ open, onClose, label, children, className }: ModalProps) {
  if (!open) return null
  return (
    <OpenModal onClose={onClose} label={label} className={className}>
      {children}
    </OpenModal>
  )
}

function OpenModal({ onClose, label, children, className }: Omit<ModalProps, "open">) {
  // The scrim covers the root's own toast host; a copy floats above it (below).
  useHoldToasts()

  return (
    <>
      <ModalShell
        onClose={onClose}
        label={label}
        scope={RK_SCOPE}
        scrimClassName="z-[200] flex items-start justify-center bg-black/60 px-3 pb-3 pt-[5%] backdrop-blur-sm"
        className="w-full max-w-[35rem] animate-rk-fadeup motion-reduce:animate-none"
      >
        <ThemedLayer>
          <div
            className={cn(
              "overflow-hidden rounded-rk-card border border-rk-line-strong bg-rk-panel text-rk-fg",
              "shadow-[0_30px_80px_-20px_rgb(0_0_0/.8)]",
              className,
            )}
          >
            {children}
          </div>
        </ThemedLayer>
      </ModalShell>
      {/* A sibling on the body, not inside the panel: the panel's entry animation leaves a
          transform on it, which would turn a fixed toast into one fixed to the panel. */}
      {typeof document !== "undefined" &&
        createPortal(
          <ThemedLayer>
            <ToastHost floating />
          </ThemedLayer>,
          document.body,
        )}
    </>
  )
}
