"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { cn } from "@/lib/utils"
import { Button, DISPLAY_VOICE, Modal } from "@boffmedia/ui"
import { AvAction } from "./av-kit"

/**
 * The frame every admin section sits in: a header that stays, a body that
 * scrolls, and an optional side pane. The body scrolls with the page, never in
 * a box of its own; `flush` is for sections made of panes, which fill the window
 * exactly and leave the page nothing to scroll.
 *
 * On a phone the title scrolls away and only the tabs stay.
 */
export function AvFrame({
  title,
  meta,
  back,
  actions,
  tabs,
  side,
  footer,
  flush,
  view,
  children,
  bodyClassName,
  headerClassName,
}: {
  title: React.ReactNode
  /** Counts and anything that needs attention, as plain text under the title. */
  meta?: React.ReactNode
  /** Set on a record's own screen: where its list is. */
  back?: { label: React.ReactNode; onClick: () => void }
  actions?: React.ReactNode
  /** A `Tabs` strip; it takes over the header's bottom rule. */
  tabs?: React.ReactNode
  /** An `AvSidePanel`. */
  side?: React.ReactNode
  /** A bar that stays under the body: what the current selection can do. */
  footer?: React.ReactNode
  /** No padding, and as tall as the window: the children are panes that scroll on their own. */
  flush?: boolean
  /** What the body is showing, when tabs change it: a new one starts at the top. */
  view?: string
  children: React.ReactNode
  bodyClassName?: string
  headerClassName?: string
}) {
  const root = React.useRef<HTMLDivElement>(null)
  const header = React.useRef<HTMLElement>(null)

  React.useEffect(() => {
    // Inside the console only: a frame shown on the styles page must not move it.
    if (root.current?.closest("[data-av-shell]")) window.scrollTo({ top: 0, behavior: "instant" })
  }, [view])

  // The docked pane is pinned under the header, whose height depends on what it carries.
  React.useEffect(() => {
    const node = header.current
    if (!node) return
    const observer = new ResizeObserver(() => root.current?.style.setProperty("--av-head", `${node.offsetHeight}px`))
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={root} className={cn("flex flex-col", flush ? "min-h-0 shrink-0 [height:calc(100dvh_-_var(--av-top))]" : "flex-[1_0_auto]")}>
      <header
        ref={header}
        className={cn(
          "shrink-0 border-b border-solid border-line bg-base",
          // On a phone the header is not a box, so the tabs can stay without the title.
          !flush && "sticky top-[var(--av-top,0px)] z-section max-md:contents",
          headerClassName,
        )}
      >
        <div
          className={cn(
            "px-7 pt-5 max-md:border-solid max-md:border-line max-md:px-4 max-md:pt-4",
            !tabs && "pb-[1.125rem] max-md:pb-4",
            !tabs && !flush && "max-md:border-b",
          )}
        >
          {back && (
            <Button variant="ghost" size="sm" voice="quiet" icon="arrowLeft" className="-ml-3 mb-1" onClick={back.onClick}>
              {back.label}
            </Button>
          )}
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <h2 className={cn(DISPLAY_VOICE, "not-italic text-28 max-md:text-24")}>{title}</h2>
              {meta && (
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 font-body text-14 leading-snug text-txt-muted">
                  {meta}
                </div>
              )}
            </div>
            {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
          </div>
        </div>
        {tabs && (
          <div
            className={cn(
              "px-7 pt-3 max-md:px-4",
              !flush && "max-md:sticky max-md:top-[var(--av-top,0px)] max-md:z-section max-md:border-b max-md:border-solid max-md:border-line max-md:bg-base",
            )}
          >
            {tabs}
          </div>
        )}
      </header>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className={cn("min-h-0 flex-1", flush ? "flex" : "px-7 py-4 max-md:px-4", bodyClassName)}>{children}</div>
          {footer && (
            <div
              className={cn(
                "flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-solid border-line bg-panel px-7 py-3 max-md:px-4",
                !flush && "sticky bottom-0 z-section",
              )}
            >
              {footer}
            </div>
          )}
        </div>
        {flush ? side : side && (
          <div className="sticky top-[calc(var(--av-top,0px)_+_var(--av-head,0px))] flex h-[calc(var(--av-vh,100dvh)_-_var(--av-top,0px)_-_var(--av-head,0px))] self-start">
            {side}
          </div>
        )}
      </div>
    </div>
  )
}

/** Search and filters above a list. */
export function AvToolbar({ children }: { children: React.ReactNode }) {
  return <div className="mb-3 flex flex-wrap items-center gap-2">{children}</div>
}

/** A titled stretch of a screen: a heading over a rule, never a box. */
export function AvGroup({
  title,
  description,
  action,
  className,
  children,
}: {
  title: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <section className={cn("mb-7", className)}>
      <header className="flex min-h-9 flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-solid border-line-2 pb-1.5">
        <h4 className="font-display text-17 font-bold not-italic leading-tight text-txt">{title}</h4>
        {action}
      </header>
      {description && <p className="mt-2.5 max-w-[70ch] font-body text-13 leading-normal text-txt-muted">{description}</p>}
      {children}
    </section>
  )
}

/** Wide enough for a list and a pane side by side, as in Packs. */
const DOCKED = "(min-width: 1361px)"

function useDocked(): boolean {
  return React.useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia(DOCKED)
      query.addEventListener("change", notify)
      return () => query.removeEventListener("change", notify)
    },
    () => window.matchMedia(DOCKED).matches,
    () => false,
  )
}

/**
 * Creates or edits a record beside its list instead of over it. Docked on a
 * wide screen, where the list stays usable; the kit's side drawer below that.
 *
 * Remount it per record (`key`), so a form never keeps the previous one.
 */
export function AvSidePanel({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  description?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  const docked = useDocked()
  const body = (
    <>
      {description && <p className="mb-4 font-body text-13 leading-normal text-txt-muted">{description}</p>}
      {children}
    </>
  )
  if (!open) return null
  if (docked) {
    return (
      <DockedPanel title={title} footer={footer} onClose={onClose}>
        {body}
      </DockedPanel>
    )
  }
  return (
    <Modal
      open
      placement="end"
      onClose={onClose}
      title={title}
      footer={footer && <div className="flex flex-1 flex-wrap items-center gap-2">{footer}</div>}
      bodyClassName={PANEL_BODY}
    >
      {body}
    </Modal>
  )
}

const PANEL_BODY = "flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain p-5 pb-0"

function DockedPanel({
  title,
  footer,
  onClose,
  children,
}: {
  title: React.ReactNode
  footer?: React.ReactNode
  onClose: () => void
  children: React.ReactNode
}) {
  const t = useTranslations("admin.crud")
  const ref = React.useRef<HTMLElement>(null)
  const titleId = React.useId()

  // Not a dialog: the list beside it stays live, so focus moves in but is not
  // trapped, and goes back to the row's button on the way out.
  React.useEffect(() => {
    const from = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    return () => from?.focus?.({ preventScroll: true })
  }, [])

  return (
    <aside
      ref={ref}
      tabIndex={-1}
      aria-labelledby={titleId}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) onClose()
      }}
      className="flex w-[23.75rem] shrink-0 flex-col border-l border-solid border-line bg-panel outline-none"
    >
      <header className="flex shrink-0 items-center gap-3 border-b border-solid border-line py-3.5 pl-5 pr-3.5">
        <h3 id={titleId} className="min-w-0 flex-1 font-display text-18 font-bold not-italic leading-tight text-txt">
          {title}
        </h3>
        <AvAction name="x" aria-label={t("closePanel")} onClick={onClose} />
      </header>
      <div className={cn("bm-scroll", PANEL_BODY)}>{children}</div>
      {footer && (
        <footer className="flex shrink-0 flex-wrap items-center gap-2 border-t border-solid border-line px-5 py-3.5">{footer}</footer>
      )}
    </aside>
  )
}

/* ---- forms inside the panel ------------------------------------------------ */

/** Layout of a form that fills an AvSidePanel, so its actions sit at the foot. */
export const AV_FORM = "flex flex-1 flex-col gap-4"

/** What the panel's owner adds to the form's actions, e.g. a delete button. */
export const AvFormExtra = React.createContext<React.ReactNode>(null)

/** Save and cancel, pinned to the bottom of the panel however long the form is. */
export function AvFormActions({
  submitLabel,
  submitting,
  disabled,
  onCancel,
}: {
  submitLabel?: React.ReactNode
  submitting?: boolean
  disabled?: boolean
  onCancel: () => void
}) {
  const t = useTranslations("admin.form")
  const extra = React.useContext(AvFormExtra)
  return (
    <div className="sticky bottom-0 z-section -mx-5 mt-auto flex items-center gap-2 border-t border-solid border-line bg-panel px-5 py-3.5">
      <Button type="submit" variant="pri" icon="check" loading={submitting} disabled={submitting || disabled}>
        {submitLabel}
      </Button>
      <Button type="button" onClick={onCancel}>
        {t("cancel")}
      </Button>
      {extra && <span className="ml-auto">{extra}</span>}
    </div>
  )
}
