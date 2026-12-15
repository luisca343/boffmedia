"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { ThemedLayer as SharedThemedLayer } from "@/components/smartrotom/behavior/ThemedLayer"
import { Button } from "./Button"
import { Icon } from "./Icon"

/** The `.wp-app` scope-root class, for the shared `ModalShell`'s portal. */
export const WP_SCOPE = "wp-app"

/** Thin wrapper so existing deep imports (`Toast.tsx`) keep working unchanged. */
export function ThemedLayer({ children }: { children: ReactNode }) {
  return <SharedThemedLayer scope={WP_SCOPE}>{children}</SharedThemedLayer>
}

export interface OverlayProps {
  onClose: () => void
  children: ReactNode
  className?: string
  /** Accessible name — the bare scrim has no natural title of its own. */
  label?: string
}

/**
 * The bare scrim, kept exported for parity with the barrel (unused internally beyond
 * `Modal` below). A skin over the shared `ModalShell`.
 */
export function Overlay({ onClose, children, className, label }: OverlayProps) {
  const t = useTranslations("wigglypop")
  return (
    <ModalShell
      onClose={onClose}
      label={label ?? t("modal.common.defaultLabel")}
      scope={WP_SCOPE}
      scrimClassName={cn(
        "z-[80] flex items-center justify-center p-5 max-[699px]:items-end max-[699px]:p-0",
        "bg-wp-scrim/40 backdrop-blur-[5px]",
        "animate-wp-fade motion-reduce:animate-none",
        className,
      )}
    >
      {children}
    </ModalShell>
  )
}

/**
 * The dialog. Portaled to `document.body`, so it sits OUTSIDE the `.wp-app` size
 * container: the `wpq-*` container variants do not apply here, and the bottom-sheet
 * behaviour at <= 699px uses plain media variants instead (in the game webview the
 * viewport width IS the app width). Centered card above, full-width sheet below.
 */
export function Modal({
  onClose,
  children,
  className,
  label,
}: {
  onClose: () => void
  children: ReactNode
  className?: string
  label?: string
}) {
  const t = useTranslations("wigglypop")
  return (
    <ModalShell
      onClose={onClose}
      label={label ?? t("modal.common.defaultLabel")}
      scope={WP_SCOPE}
      scrimClassName="z-[80] flex items-center justify-center p-5 max-[699px]:items-end max-[699px]:p-0 bg-wp-scrim/40 backdrop-blur-[5px] animate-wp-fade motion-reduce:animate-none"
      className={cn(
        "wp-noscroll max-h-[88vh] w-[min(32.5rem,94vw)] overflow-y-auto",
        "rounded-[22px] border border-wp-line bg-wp-surface text-wp-ink shadow-wp-modal",
        "max-[699px]:max-h-[92vh] max-[699px]:w-full max-[699px]:rounded-b-none",
        "animate-wp-pop max-[699px]:[animation:wpq-sheet-in_.22s_ease-out] motion-reduce:animate-none",
        className,
      )}
    >
      {children}
    </ModalShell>
  )
}

export function ModalHead({
  title,
  sub,
  onClose,
}: {
  title: string
  sub?: ReactNode
  onClose: () => void
}) {
  const t = useTranslations("wigglypop")
  return (
    <div className="flex items-start gap-3 border-b border-wp-line px-5 pb-3.5 pt-[1.125rem]">
      <div className="flex-1">
        <h2 className="font-wp text-[1.1875rem] font-extrabold text-wp-ink">{title}</h2>
        {sub && <p className="mt-1 font-wp text-[0.78125rem] font-semibold text-wp-ink-3">{sub}</p>}
      </div>
      <Button variant="ghost" iconOnly onClick={onClose} aria-label={t("common.close")}>
        <Icon name="x" size={18} />
      </Button>
    </div>
  )
}

/** The green success panel every completed flow lands on. */
export function ModalDone({
  title,
  children,
  actions,
}: {
  title: string
  children: ReactNode
  actions: ReactNode
}) {
  return (
    <div className="px-6 py-8 text-center">
      <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-wp-ok/40 bg-wp-ok/[.16]">
        <Icon name="check" size={32} stroke={2.5} className="text-wp-ok" />
      </div>
      <h2 className="font-wp text-[1.375rem] font-extrabold text-wp-ink">{title}</h2>
      <p className="mt-2 font-wp text-[0.84375rem] font-semibold leading-relaxed text-wp-ink-2">
        {children}
      </p>
      <div className="mt-6 flex justify-center gap-2.5">{actions}</div>
    </div>
  )
}
