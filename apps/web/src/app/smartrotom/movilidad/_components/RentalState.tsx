"use client"

import { useTranslations } from "next-intl"
import { minutesLeft, type Contract } from "../_utils/rental"
import { MbState } from "./icons"

const KNOWN = ["HOLD", "RETURN", "RESCUE", "STORING", "CLAIM", "COLLECTING", "REVIEW"] as const
/** With this much left the time is a warning: it is when the server starts to offer more. */
const SHORT = 300

/** How a rental stands: the time left while it runs, and the step it is in once it does not. */
export function RentalState({ contract, now }: { contract: Contract; now: number }) {
  const t = useTranslations("movil.rent")
  if (contract.state === "ACTIVE" && contract.until > now) {
    return (
      <MbState icon="clock" tone={contract.until - now <= SHORT ? "care" : "info"}>
        {t("left", { count: minutesLeft(contract.until, now) })}
      </MbState>
    )
  }
  const state = KNOWN.find((s) => s === contract.state)
  return (
    <MbState icon={state === "REVIEW" || state === "RESCUE" ? "warn" : "clock"} tone={state === "REVIEW" ? "stop" : "care"}>
      {contract.state === "ACTIVE" ? t("over") : t(`state.${state ?? "other"}`)}
    </MbState>
  )
}
