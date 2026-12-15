"use client"

import { useTranslations } from "next-intl"
import type { VoltorbRun } from "../_utils/scoring"

interface MessagesProps {
  run: VoltorbRun
  memoMode: boolean
  /** The multiplier of the card just flipped; `null` after coming back to a saved round. */
  last: number | null
}

/**
 * The LED line of the machine, and a live region: it says how the round stands and, when it
 * ends, the verdict («¡BOMBA!», «¡NIVEL COMPLETADO!») with what it did to the bank.
 */
export default function Messages({ run, memoMode, last }: MessagesProps) {
  const t = useTranslations("arcade")

  let message: string
  let sub: string
  if (run.status === "lost") {
    message = t("voltorb.msg.lost")
    sub = t("voltorb.sub.lost", { lost: run.lostCoins, banked: run.banked })
  } else if (run.status === "cleared") {
    message = t("voltorb.msg.cleared")
    sub = t("voltorb.sub.cleared", { round: run.round })
  } else if (memoMode) {
    message = t("voltorb.msg.memo")
    sub = t("voltorb.sub.memo")
  } else if (run.flips === 0) {
    message = t("voltorb.msg.start", { level: run.level })
    sub = t("voltorb.sub.start")
  } else {
    message = last ? t("voltorb.msg.turn", { value: last, round: run.round }) : t("voltorb.msg.turnSaved", { round: run.round })
    sub = t("voltorb.sub.turn", { count: run.flips })
  }

  return (
    <div role="status" className="ar-ledline min-w-0">
      <b className="ar-led-n break-words font-ar-mono text-[20px] leading-[1.15] !whitespace-normal">{message}</b>
      <small className="font-ar text-[13.5px] text-[#f3d5ae]">{sub}</small>
    </div>
  )
}
