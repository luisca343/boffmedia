"use client"

import { useEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { IconButton } from "./controls"

/**
 * The result flash: one line saying what just happened, bottom of the app. There is no «Deshacer»
 * (owner decision Q7): an action either asked for confirmation first or says plainly what it did.
 * It closes itself after `autoCloseMs` and can always be closed by hand.
 */
export function Flash({ message, onClose, autoCloseMs = 6000 }: { message: string; onClose: () => void; autoCloseMs?: number }) {
  const t = useTranslations("boletin.dialogs")
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!autoCloseMs) return
    const id = setTimeout(() => closeRef.current(), autoCloseMs)
    return () => clearTimeout(id)
  }, [message, autoCloseMs])

  return (
    <div className="flash" role="status">
      <span className="gb-grow">{message}</span>
      <IconButton icon="close" label={t("dismissFlash")} style={{ color: "var(--p)" }} onClick={onClose} />
    </div>
  )
}
