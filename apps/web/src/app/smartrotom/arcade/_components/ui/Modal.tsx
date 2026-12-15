"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { useArcadePrefs } from "../../_hooks/useArcadePrefs"
import { Button } from "./Button"
import { Icon } from "./Icon"

export interface ArModalProps {
  open: boolean
  onClose: () => void
  title: ReactNode
  kicker?: string
  children: ReactNode
  footer?: ReactNode
  /** Body scrolls internally past this height, so the dialog never grows off-screen. */
  size?: "sm" | "md" | "lg"
  /** A destructive confirm (`bad`) rims itself in the error tone instead of amber. */
  variant?: "cyan" | "magenta" | "bad"
}

/** The arcade's scope-root classes, for the shared `ModalShell`'s portal. */
export const AR_SCOPE = "ar-app font-ar text-ar-ink"

const SIZE = { sm: "max-w-[28.75rem]", md: "max-w-[35rem]", lg: "max-w-[56.25rem]" } as const

const VARIANT = {
  cyan: "border-ar-line",
  magenta: "border-ar-line",
  bad: "border-ar-bad/70",
} as const

/**
 * The arcade's only dialog: a skin over the shared `ModalShell`. Portal, Escape, scrim
 * dismiss, scroll lock, focus trap/restore and dialog semantics all come from there; this
 * file only owns the Cabina skin. The portal sits outside the `.ar-app` container, so the
 * bottom-sheet switch under 700px is a viewport query, not a container one, and the two
 * switches Ajustes writes (`data-lights`, `data-motion`) are set again on a wrapper inside
 * the panel: without it Luces = Apagadas would still glow in a dialog.
 */
export function Modal({
  open,
  onClose,
  title,
  kicker,
  children,
  footer,
  size = "md",
  variant = "cyan",
}: ArModalProps) {
  const t = useTranslations("arcade")
  const { scanlines, motion } = useArcadePrefs()
  if (!open) return null

  return (
    <ModalShell
      onClose={onClose}
      label={typeof title === "string" ? title : t("common.dialog")}
      scope={AR_SCOPE}
      scrimClassName="z-[200] grid place-items-center bg-black/65 p-5 max-[699px]:place-items-end max-[699px]:p-0"
      className={cn(
        "relative flex max-h-full w-full flex-col gap-[18px] overflow-auto rounded-[14px] border-2 bg-ar-bg-2 p-6 outline-none",
        "max-[699px]:max-h-[92%] max-[699px]:rounded-b-none max-[699px]:px-4 max-[699px]:py-[18px]",
        // In the 1920x1080 game browser the page is zoomed 1.3333 (`.ar-frame`); the dialog
        // lives in a portal outside it, so it gets the same zoom (and 1/1.3333 of the height).
        "min-[1800px]:max-h-[75%] min-[1800px]:[zoom:1.3333]",
        SIZE[size],
        VARIANT[variant],
      )}
    >
      <div className="ar-app contents" data-lights={scanlines} data-motion={motion ? "on" : "off"}>
        <div className="flex items-start justify-between gap-4">
          <div>
            {kicker && <div className="mb-1.5 font-ar-mono text-[12px] text-ar-dim">{kicker}</div>}
            <h2 className="font-ar-display text-[20px] font-normal leading-tight text-ar-ink">{title}</h2>
          </div>
          <Button
            variant="neutral"
            size="md"
            iconOnly
            onClick={onClose}
            aria-label={t("common.close")}
            className="shrink-0"
          >
            <Icon.X s={14} />
          </Button>
        </div>

        <div className="ar-scroll overflow-y-auto font-ar text-[15px] leading-relaxed text-ar-ink">{children}</div>

        {footer && <div className="flex flex-wrap justify-end gap-2">{footer}</div>}
      </div>
    </ModalShell>
  )
}
