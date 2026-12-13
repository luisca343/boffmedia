// DESK + PAPER. Three skins over the one shared `ModalShell` (portal, Escape, Tab trap, scroll
// lock, focus restore, dialog semantics — never re-implemented here):
//
//   Modal  the replay: a navy desk card, centred (+ `Overlay`, the bare scrim, kept for the styleguide)
//   Sheet  the phone's bottom sheets (chapters, ficha, Pokémon, stamp): paper-coloured
//   Menu   settings and shortcuts: a paper panel anchored above the bar's menu button

"use client"

import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import type { LayoutMode } from "../../_utils/layout"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { Icon } from "./Icon"
import { PS_SCOPE } from "./ThemedLayer"

/** The close button every skin carries. Ink on paper, chrome on the desk card. */
function CloseButton({ onClose, tone }: { onClose: () => void; tone: "desk" | "paper" }) {
  const t = useTranslations("pasaporte")
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={t("modal.close")}
      className={cn(
        "grid h-10 w-10 flex-none place-items-center rounded-[10px] border transition-colors",
        tone === "desk"
          ? "border-ps-gild-hi/30 text-ps-gild-hi hover:bg-ps-gild-hi/10"
          : "border-ps-ink/35 text-ps-ink hover:bg-ps-ink/[.08]",
      )}
    >
      <Icon name="x" className="h-[1.125rem] w-[1.125rem]" />
    </button>
  )
}

export interface OverlayProps {
  onClose: () => void
  children: ReactNode
  className?: string
  /** Accessible name — the scrim has no natural title of its own. */
  label?: string
}

/**
 * The bare scrim. Nothing in the book uses it any more; the styleguide's primitives chapter
 * still renders it, so it stays (drop it together with that chapter's demo).
 */
export function Overlay({ onClose, children, className, label }: OverlayProps) {
  const t = useTranslations("pasaporte")
  return (
    <ModalShell
      onClose={onClose}
      label={label ?? t("modal.dialog")}
      scope={PS_SCOPE}
      scrimClassName={cn("z-[80] flex items-center justify-center bg-[rgb(var(--ps-scrim)/.7)] p-5 animate-ps-fade", className)}
    >
      {children}
    </ModalShell>
  )
}

/**
 * The replay dialog. `closeOnEscape` is false while something stacked on top of it owns Escape.
 */
export function Modal({
  title,
  eyebrow,
  onClose,
  children,
  className,
  closeOnEscape = true,
}: {
  title: string
  /** The small label above the title («Repetición»). */
  eyebrow?: string
  onClose: () => void
  children: ReactNode
  className?: string
  closeOnEscape?: boolean
}) {
  return (
    <ModalShell
      onClose={onClose}
      label={title}
      scope={PS_SCOPE}
      closeOnEscape={closeOnEscape}
      scrimClassName="z-[80] flex items-center justify-center p-5 bg-[rgb(var(--ps-scrim)/.7)] animate-ps-fade"
      className={cn(
        "relative max-h-[88dvh] w-[min(45rem,92vw)] overflow-hidden overflow-y-auto ps-scroll",
        "rounded-2xl border border-ps-gild/20 bg-ps-desk-lo shadow-[0_25px_50px_-12px_rgba(0,0,0,.5)]",
        "animate-ps-sheet-in",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-ps-gild/20 px-[1.125rem] py-3">
        <div className="min-w-0">
          {eyebrow && (
            <p className="font-ps-mono text-[0.6875rem] font-medium uppercase tracking-[.12em] text-ps-gild-hi">
              {eyebrow}
            </p>
          )}
          <h2 className="truncate font-ps-ceremony text-[1.375rem] leading-tight text-ps-chrome-fg">{title}</h2>
        </div>
        <CloseButton onClose={onClose} tone="desk" />
      </div>
      {children}
    </ModalShell>
  )
}

/**
 * A bottom sheet on paper, for the phone. `label` is the dialog's accessible name; `title`
 * (optional) is shown in the header, otherwise the header shows `eyebrow`.
 */
export function Sheet({
  label,
  title,
  eyebrow,
  onClose,
  children,
  className,
  closeOnEscape = true,
}: {
  label: string
  title?: string
  eyebrow?: string
  onClose: () => void
  children: ReactNode
  className?: string
  closeOnEscape?: boolean
}) {
  return (
    <ModalShell
      onClose={onClose}
      label={label}
      scope={PS_SCOPE}
      closeOnEscape={closeOnEscape}
      scrimClassName="z-[70] flex items-end justify-center bg-[rgb(var(--ps-scrim)/.7)] animate-ps-fade"
      className={cn(
        "ps-paper-surface ps-uv-paper relative max-h-[82dvh] w-full max-w-[34rem] overflow-y-auto ps-scroll",
        "rounded-t-2xl px-[1.125rem] pb-5 pt-4 text-ps-ink font-ps shadow-[0_-12px_30px_rgba(0,0,0,.5)]",
        "animate-ps-sheet-in",
        className,
      )}
    >
      <div className="relative z-[1]">
        <div className="mb-2 flex items-center justify-between gap-3">
          {title ? (
            <h2 className="min-w-0 font-ps-ceremony text-[1.5rem] leading-tight">{title}</h2>
          ) : (
            <p className="font-ps-mono text-[0.6875rem] font-medium uppercase tracking-[.12em] text-ps-ink-soft">
              {eyebrow}
            </p>
          )}
          <CloseButton onClose={onClose} tone="paper" />
        </div>
        {children}
      </div>
    </ModalShell>
  )
}

/** Bar height + 8 px, as literal classes (the scrim cannot take a style). */
const MENU_GAP: Record<LayoutMode, string> = {
  wide: "pb-[68px]",
  narrow: "pb-[64px]",
  compact: "pb-[52px]",
  phone: "pb-[72px]",
}

/**
 * The settings and shortcuts panel. Transparent scrim (a click outside closes it), panel
 * anchored above the bar: the gap under it is the layout's bar height plus 8 px.
 */
export function Menu({
  label,
  mode,
  onClose,
  children,
}: {
  label: string
  mode: LayoutMode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <ModalShell
      onClose={onClose}
      label={label}
      scope={PS_SCOPE}
      scrimClassName={cn("z-[70] flex items-end justify-end pr-3.5", MENU_GAP[mode])}
      className={cn(
        "ps-paper-surface ps-uv-paper relative w-[18.125rem] max-w-[calc(100vw-1.75rem)] overflow-hidden rounded-xl p-3",
        "font-ps text-ps-ink shadow-[0_18px_40px_rgba(0,0,0,.5)] animate-ps-sheet-in",
      )}
    >
      <div className="relative z-[1]">{children}</div>
    </ModalShell>
  )
}
