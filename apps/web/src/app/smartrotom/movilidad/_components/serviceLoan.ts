import type { ServiceLoan } from "../_hooks/useMarket"

/** How each moment of a service loan reads. */
export const LOAN_LOOK: Record<string, { icon: "clock" | "key" | "go" | "return"; tone: "info" | "ok" | "care"; text: "invited" | "accepted" | "out" | "returnOnly" }> = {
  INVITED: { icon: "clock", tone: "info", text: "invited" },
  ACCEPTED: { icon: "key", tone: "ok", text: "accepted" },
  OUT: { icon: "go", tone: "ok", text: "out" },
  RETURN_ONLY: { icon: "return", tone: "care", text: "returnOnly" },
}

/** The server writes «Hinorashi Ponchu · 1234 BCD»: the model is what comes before the plate. */
export const loanModel = (loan: ServiceLoan): string => loan.label.split(" · ")[0]
