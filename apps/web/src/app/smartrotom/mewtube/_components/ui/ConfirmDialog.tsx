"use client"

import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { Button } from "./Button"

interface ConfirmDialogProps {
  open: boolean
  title: string
  /** One sentence saying what happens and whether it can be undone. */
  message: string
  cancelLabel: string
  /** The destructive action, drawn as the accent button. */
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
  /** Disables both buttons while the action runs. */
  pending?: boolean
}

/**
 * Confirmation on ModalShell (portal, Escape, focus trap, focus back to the
 * trigger). Title, one sentence, Cancelar and the destructive action as the
 * accent button. The scope class keeps the mtb tokens inside the portal.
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
      scope="mtb-app"
      scrimClassName="z-50 grid place-items-center bg-black/60 p-4"
      className="w-full max-w-[420px] rounded-mtb-2xl border border-mtb-line-2 bg-mtb-surface p-6 font-mtb text-mtb-ink"
    >
      <h2 className="m-0 font-mtb-display text-mtb-h3">{title}</h2>
      <p className="mb-0 mt-2 text-mtb-body text-mtb-ink-2">
        {message}
      </p>
      <div className="mt-6 flex justify-end gap-2">
        <Button variant="quiet" onClick={onCancel} disabled={pending}>
          {cancelLabel}
        </Button>
        <Button variant="accent" onClick={onConfirm} disabled={pending}>
          {confirmLabel}
        </Button>
      </div>
    </ModalShell>
  )
}
