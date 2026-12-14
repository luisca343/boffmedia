"use client"

import { useEffect, useId, useRef } from "react"
import type { KeyboardEvent } from "react"

interface PopProps {
  title: string
  text: string
  primaryLabel: string
  secondaryLabel: string
  onPrimary: () => void
  onSecondary: () => void
  /** Esc or a strike outside the pop and its trigger. Same effect as dismissing it. */
  onClose: () => void
}

/**
 * A small confirmation popover. Render it only while open, inside the trigger's `position: relative`
 * wrapper (`.mn-quit`): that wrapper is the anchor, so a click on the trigger itself is not an
 * "outside strike" and the trigger can toggle the pop. Focus moves to the primary button on open
 * and goes back to where it was on close.
 */
export function Pop({ title, text, primaryLabel, secondaryLabel, onPrimary, onSecondary, onClose }: PopProps) {
  const ref = useRef<HTMLDivElement>(null)
  const primaryRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const titleId = useId()
  const textId = useId()

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    primaryRef.current?.focus()
    return () => {
      const active = document.activeElement
      if (!active || active === document.body || ref.current?.contains(active)) previous?.focus?.()
    }
  }, [])

  useEffect(() => {
    const anchor = ref.current?.parentElement
    function strike(e: PointerEvent) {
      const target = e.target as Node | null
      if (target && anchor?.contains(target)) return
      closeRef.current()
    }
    document.addEventListener("pointerdown", strike)
    return () => document.removeEventListener("pointerdown", strike)
  }, [])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "Escape") return
    e.stopPropagation()
    onClose()
  }

  return (
    <div ref={ref} className="mn-pop" role="alertdialog" aria-labelledby={titleId} aria-describedby={textId} onKeyDown={onKeyDown}>
      <b id={titleId}>{title}</b>
      <span id={textId}>{text}</span>
      <div className="mn-pop-btns">
        <button ref={primaryRef} type="button" className="mn-btn pri sm" onClick={onPrimary}>
          {primaryLabel}
        </button>
        <button type="button" className="mn-btn sm" onClick={onSecondary}>
          {secondaryLabel}
        </button>
      </div>
    </div>
  )
}
