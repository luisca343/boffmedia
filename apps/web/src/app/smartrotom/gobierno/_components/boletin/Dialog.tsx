"use client"

import { useEffect, useId, useRef, type FormEvent, type KeyboardEvent, type ReactNode } from "react"
import { useTranslations } from "next-intl"
import { Button, IconButton, cx, type ButtonTone } from "./controls"
import { Why } from "./marks"

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export interface DialogProps {
  kicker?: string
  title: string
  intro?: ReactNode
  wide?: boolean
  /** Multi-step dialogs: shows «Paso n de m» in the kicker and a Back button after step 1. */
  step?: { current: number; total: number }
  okLabel: string
  okTone?: ButtonTone
  /** Called on the primary button and on Enter in a field. The parent validates. */
  onOk: () => void
  onBack?: () => void
  onClose: () => void
  /** Spinner on the primary button while the request runs; the form is not resubmitted. */
  busy?: boolean
  /** The primary button stays visible but cannot be pressed; pair it with `okNote` (the reason). */
  okDisabled?: boolean
  /** Printed beside the primary button, e.g. why it is disabled. */
  okNote?: ReactNode
  /** A failure that belongs to the whole form rather than one field. */
  blockError?: string | null
  children: ReactNode
}

/**
 * The kit dialog. It renders inside `.gb-app` (not in a portal) so the kit's variables and the
 * `gbq-phone` container query reach it: at phone width it becomes a bottom sheet. Focus moves in on
 * open, Tab wraps inside, Escape closes, and focus returns to the opener on close.
 */
export function Dialog({
  kicker,
  title,
  intro,
  wide,
  step,
  okLabel,
  okTone = "pri",
  onOk,
  onBack,
  onClose,
  busy,
  okDisabled,
  okNote,
  blockError,
  children,
}: DialogProps) {
  const t = useTranslations("boletin.dialogs")
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const noteId = useId()
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const body = panel.current?.querySelector<HTMLElement>(".db")
    const target = body?.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), textarea:not([disabled])")
      ?? panel.current?.querySelector<HTMLElement>(FOCUSABLE)
      ?? panel.current
    target?.focus()
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation()
        closeRef.current()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      opener?.focus?.()
    }
  }, [])

  const trap = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !panel.current) return
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE))
    if (items.length === 0) return e.preventDefault()
    const first = items[0]
    const last = items[items.length - 1]
    const active = document.activeElement
    if (e.shiftKey && (active === first || active === panel.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && active === last) {
      e.preventDefault()
      first.focus()
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!busy && !okDisabled) onOk()
  }

  return (
    <div className="scrim">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx("dlg", wide && "wide")}
        onKeyDown={trap}
      >
        <div className="dh">
          <div className="gb-grow">
            <div className="kick">
              {kicker}
              {step && ` · ${t("stepOf", { step: step.current, total: step.total })}`}
            </div>
            <h2 id={titleId} className="h3" style={{ fontSize: 24, marginTop: 4 }}>
              {title}
            </h2>
          </div>
          <IconButton icon="close" label={t("close")} onClick={onClose} />
        </div>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="db scroll">
            {intro && <p>{intro}</p>}
            {children}
            {blockError && (
              <div className="err" role="alert" style={{ padding: "10px 12px", border: "1.5px solid var(--bad)" }}>
                {blockError}
              </div>
            )}
          </div>
          <div className="df">
            {onBack && (
              <Button tone="qui" onClick={onBack}>
                {t("back")}
              </Button>
            )}
            <span className="gb-grow" />
            {okNote && <Why id={noteId}>{okNote}</Why>}
            <Button tone="qui" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" tone={okTone} loading={busy} disabled={okDisabled} aria-describedby={okNote ? noteId : undefined}>
              {okLabel}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
