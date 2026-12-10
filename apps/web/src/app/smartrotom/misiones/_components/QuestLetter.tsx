"use client"

import { useEffect, useLayoutEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import type { QuestData } from "../_types"
import { useBoard } from "../_hooks/useBoard"
import { QuestSheet } from "./QuestSheet"

/** The scope-root classes the portal re-applies so the letter keeps the board's tokens. */
const SCOPE = "ms-app font-ms"

/**
 * Centres the letter as it opens, then pins that top: the abandon confirm and the outcome note make
 * the letter grow, and a centred dialog would slide up under the pointer. It grows downward instead
 * and scrolls inside once it reaches the window. The pin is a CSS variable the panel's max-height
 * subtracts, and a window resize centres it again, so a shrunk window never leaves it below the fold.
 */
function PinTop() {
  const marker = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const panel = marker.current?.parentElement
    const scrim = panel?.parentElement
    if (!panel || !scrim) return
    const pin = () => {
      panel.style.setProperty("--pin", "0px")
      const pad = parseFloat(getComputedStyle(scrim).paddingTop) || 0
      const free = scrim.clientHeight - 2 * pad
      const top = Math.max(0, (free - panel.getBoundingClientRect().height) / 2)
      panel.style.setProperty("--pin", `${top}px`)
    }
    pin()
    window.addEventListener("resize", pin)
    return () => window.removeEventListener("resize", pin)
  }, [])
  return <span ref={marker} hidden />
}

/**
 * The encargo as a letter in a dialog: ModalShell gives it role=dialog, Esc,
 * the Tab trap and focus return; the sheet inside is shared with the misión page.
 */
export function QuestLetter({ quest, onClose }: { quest: QuestData; onClose: () => void }) {
  const tLetter = useTranslations("misiones.questLetter")
  const closeRef = useRef<HTMLButtonElement>(null)
  // The replace prompt stacks over the letter: Esc belongs to it, not to both.
  const { replaceFor } = useBoard()

  // A link inside the letter (giver, required quest, chain) leaves the board:
  // the letter lives in the layout, so it must close itself when the route changes.
  const pathname = usePathname()
  const openedOn = useRef(pathname)
  useEffect(() => {
    if (pathname !== openedOn.current) onClose()
  }, [pathname, onClose])

  return (
    <ModalShell
      onClose={onClose}
      closeOnEscape={!replaceFor}
      label={quest.name}
      scope={SCOPE}
      scrimClassName="z-[200] grid items-start justify-items-center overflow-y-auto bg-[rgba(20,12,6,.72)] p-3 sm:p-6"
      className="ms-carta ms-scroll mt-[var(--pin,0px)] max-h-[calc(100dvh_-_1.5rem_-_var(--pin,0px))] overflow-y-auto outline-none sm:max-h-[calc(100dvh_-_3rem_-_var(--pin,0px))]"
    >
      <PinTop />
      <QuestSheet
        quest={quest}
        titleAs="h2"
        actions={
          <button ref={closeRef} type="button" onClick={onClose} className="ms-btn ms-btn-line shrink-0">
            {tLetter("close")}
          </button>
        }
        // The button is replaced by its status line; keep focus inside the dialog.
        onTracked={() => closeRef.current?.focus()}
      />
    </ModalShell>
  )
}
