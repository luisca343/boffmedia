"use client"

import { useTranslations } from "next-intl"
import { Button, Icon, Modal } from "../../_components/ui"

interface ConfirmationDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  titleKey: string
  descriptionKey: string
  /** ICU arguments for `descriptionKey` — the coin figures the confirm quotes. */
  descriptionValues?: Record<string, string | number>
  confirmKey: string
  cancelKey: string
  /** Leave through a link instead of a callback (the quit dialogs go back to Hoy). */
  confirmHref?: string
  variant: "quit" | "new"
}

// Leaving the cabinet is the destructive one; starting a round is not.
const VARIANT = {
  quit: { tone: "bad", button: "bad" },
  new: { tone: "cyan", button: "amber" },
} as const

export default function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  titleKey,
  descriptionKey,
  descriptionValues,
  confirmKey,
  cancelKey,
  confirmHref,
  variant,
}: ConfirmationDialogProps) {
  const t = useTranslations("arcade")
  const skin = VARIANT[variant]
  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      size="sm"
      variant={skin.tone}
      kicker={t("common.confirm")}
      title={t(titleKey)}
      footer={
        <>
          <Button variant="neutral" size="sm" onClick={onClose}>
            {t(cancelKey)}
          </Button>
          <Button
            variant={skin.button}
            size="sm"
            icon={variant === "quit" ? <Icon.X s={12} /> : <Icon.Coin s={14} />}
            href={confirmHref}
            onClick={onConfirm}
          >
            {t(confirmKey)}
          </Button>
        </>
      }
    >
      <p className="text-center font-ar text-[0.8125rem] leading-relaxed text-ar-ink-dim">
        {t(descriptionKey, descriptionValues)}
      </p>
    </Modal>
  )
}
