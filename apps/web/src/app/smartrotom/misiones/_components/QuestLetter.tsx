"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import type { QuestData } from "../_types"
import { useBoard } from "../_hooks/useBoard"
import { QuestSheet } from "./QuestSheet"

/** The scope-root classes the portal re-applies so the letter keeps the board's tokens. */
const SCOPE = "ms-app font-ms"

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
      scrimClassName="z-[200] grid place-items-center overflow-y-auto bg-[rgba(20,12,6,.72)] p-3 sm:p-6"
      className="ms-carta ms-scroll max-h-[calc(100dvh_-_1.5rem)] overflow-y-auto outline-none sm:max-h-[calc(100dvh_-_3rem)]"
    >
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
