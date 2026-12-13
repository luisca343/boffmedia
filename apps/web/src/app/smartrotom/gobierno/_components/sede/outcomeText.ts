import type { Buscado } from "../../_types"
import { nameOf } from "../../_utils/personRef"

/** A translator scoped to `boletin.sede.sebusca` (the caller owns the hook). */
type Translate = (key: string, values?: Record<string, string | number>) => string

/**
 * How a closed order reads: who captured it and who was paid the bounty, or that it was withdrawn.
 * The payee can be «Reservado» (the server masks it from the wanted person), and then it reads that way.
 * `amount` is the formatted bounty, `reserved` the translated «Reservado». Returns null while the order is still in force.
 */
export function outcomeText(t: Translate, b: Pick<Buscado, "status" | "capturedBy" | "outcome">, amount: string, reserved: string): string | null {
  if (b.status === "withdrawn") return t("outcome.withdrawn")
  if (b.status !== "captured") return null
  const person = b.outcome?.captor ?? b.capturedBy
  const captor = person ? nameOf(person, reserved) : "—"
  const payee = b.outcome?.payee ? nameOf(b.outcome.payee, reserved) : "—"
  switch (b.outcome?.paidFor) {
    case "aviso":
      return t("outcome.aviso", { captor, payee, amount })
    case "oficial":
      return t("outcome.oficial", { captor, payee, amount })
    case "nadie":
      return t("outcome.nadie", { captor })
    default:
      return t("outcome.plain", { captor })
  }
}
