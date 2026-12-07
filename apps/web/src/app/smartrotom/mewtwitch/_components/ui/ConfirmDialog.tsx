"use client"

import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { Button } from "./Button"

interface ConfirmDialogProps {
  open: boolean
  title: string
  /** One sentence saying what happens and whether it can be undone. */
  message: string
  cancelLabel: string
  /** The action being confirmed. */
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  /** Disables both buttons while the action runs. */
  pending?: boolean
}

/**
 * Confirmation on ModalShell (portal, Escape, focus trap, focus back to the
 * trigger) in the Panel look: square, `mtw-surface`, `mtw-line-2` frame and the
 * 3 px top bar. The scope class keeps the mtw tokens inside the portal.
 */
export function ConfirmDialog({
  open,
  title,
  message,
  cancelLabel,
  confirmLabel,
  onConfirm,
  onCancel,
  pending,
}: ConfirmDialogProps) {
  if (!open) return null
  return (
    <ModalShell
      onClose={onCancel}
      label={title}
      scope="mtw-app"
      scrimClassName="z-50 grid place-items-center bg-black/60 p-4"
      className="box-border w-full max-w-[420px] border border-mtw-line-2 border-t-mtw-tally border-t-mtw-pending bg-mtw-surface p-6 font-mtw text-mtw-ink"
    >
      <h2 className="m-0 font-mtw-display text-mtw-h3">{title}</h2>
      <p className="mb-0 mt-2 font-mtw text-mtw-body text-mtw-ink-2">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={pending}>
          {cancelLabel}
        </Button>
        <Button variant="primary" onClick={onConfirm} disabled={pending}>
          {confirmLabel}
        </Button>
      </div>
    </ModalShell>
  )
}
