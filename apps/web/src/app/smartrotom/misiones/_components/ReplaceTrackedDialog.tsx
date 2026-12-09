"use client"

import { useEffect, useRef } from "react"
import { useTranslations } from "next-intl"
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell"
import { useBoard } from "../_hooks/useBoard"
import { sealOf } from "../_utils/status"
import { Seal } from "./Seal"

/** The scope-root classes the portal re-applies so the prompt keeps the board's tokens. */
const SCOPE = "ms-app font-ms"

/**
 * «Ya hay tres clavadas»: the prompt a fourth pin opens (B-78). It lists the three pinned
 * quests to pick the one to replace, and «Cancelar» leaves everything as it was. ModalShell
 * gives it the dialog role, Esc, the Tab trap and focus return to the control that opened it;
 * focus lands on «Cancelar» because the safe answer is the one Enter should give.
 */
export function ReplaceTrackedDialog() {
  const t = useTranslations("misiones.replaceTracked")
  const { replaceFor, cancelReplace } = useBoard()
  if (!replaceFor) return null

  return (
    <ModalShell
      onClose={cancelReplace}
      label={t("title")}
      scope={SCOPE}
      scrimClassName="z-[210] grid place-items-center overflow-y-auto bg-[rgba(20,12,6,.72)] p-3 sm:p-6"
      className="ms-carta ms-scroll max-h-[calc(100dvh_-_1.5rem)] max-w-[30rem] overflow-y-auto outline-none sm:max-h-[calc(100dvh_-_3rem)]"
    >
      <Prompt />
    </ModalShell>
  )
}

/** The prompt's content. Its own component so its effect runs once ModalShell has mounted the portal. */
function Prompt() {
  const t = useTranslations("misiones.replaceTracked")
  const { replaceFor, trackedQuests, confirmReplace, cancelReplace } = useBoard()
  const cancelRef = useRef<HTMLButtonElement>(null)

  // ModalShell focuses the first control as it opens; one frame later the prompt moves it to Cancelar.
  useEffect(() => {
    const frame = requestAnimationFrame(() => cancelRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [])

  if (!replaceFor) return null

  return (
    <>
      <h2 className="text-[24px] font-semibold leading-[1.1] text-ms-ink-1">{t("title")}</h2>
      <p className="text-[16px] leading-[1.3]">{t("body", { name: replaceFor.name })}</p>
      <ul className="flex flex-col gap-2">
        {trackedQuests.map((quest) => (
          <li key={quest.id}>
            <button
              type="button"
              onClick={() => confirmReplace(quest)}
              className="ms-btn ms-btn-line !h-auto min-h-[44px] w-full !justify-start gap-3 !whitespace-normal py-1.5 text-left"
            >
              <Seal state={sealOf(quest)} size={24} />
              <span className="min-w-0 flex-1 normal-case tracking-normal [font-family:inherit] text-[16px] font-semibold">{quest.name}</span>
              <span className="flex-none text-[12px]">{t("unpin")}</span>
            </button>
          </li>
        ))}
      </ul>
      <button ref={cancelRef} type="button" onClick={cancelReplace} className="ms-btn ms-btn-ink self-start">
        {t("cancel")}
      </button>
    </>
  )
}
