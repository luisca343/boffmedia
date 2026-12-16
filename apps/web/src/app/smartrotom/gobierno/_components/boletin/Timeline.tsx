"use client"

import { useState, type ReactNode } from "react"
import { AreaField } from "./fields"
import { Dialog } from "./Dialog"

export interface TimelineEntry {
  id: string
  when: string
  who: string
  text: ReactNode
}

/** The diligencias log of a case: when, who, what. Stacks to one column on a phone. */
export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <div role="list">
      {entries.map((e) => (
        <div key={e.id} className="log" role="listitem">
          <span className="wn">{e.when}</span>
          <span className="gb-b">{e.who}</span>
          <span>{e.text}</span>
        </div>
      ))}
    </div>
  )
}

/**
 * The one dialog behind «Añadir información» (citizen) and «Añadir diligencia» (officer): a written
 * note of at least `min` characters. The caller owns the request and the copy; a failure it throws
 * is printed in the dialog with its own message, and nothing is closed until the write succeeds.
 */
export function WrittenNoteDialog({
  kicker,
  title,
  intro,
  label,
  placeholder,
  okLabel,
  min,
  shortText,
  failedText,
  onSubmit,
  onClose,
}: {
  kicker: string
  title: string
  intro?: ReactNode
  label: string
  placeholder?: string
  okLabel: string
  min: number
  shortText: string
  failedText: (error: unknown) => string
  onSubmit: (text: string) => Promise<void>
  onClose: () => void
}) {
  const [text, setText] = useState("")
  const [busy, setBusy] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (text.trim().length < min) {
      setFieldError(shortText)
      return
    }
    setFieldError(null)
    setBusy(true)
    try {
      await onSubmit(text.trim())
      onClose()
    } catch (e) {
      setError(failedText(e))
      setBusy(false)
    }
  }

  return (
    <Dialog kicker={kicker} title={title} intro={intro} okLabel={okLabel} busy={busy} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <AreaField
        label={label}
        value={text}
        placeholder={placeholder}
        error={fieldError}
        maxLength={1000}
        onChange={(v) => {
          setText(v)
          if (fieldError && v.trim().length >= min) setFieldError(null)
        }}
      />
    </Dialog>
  )
}
