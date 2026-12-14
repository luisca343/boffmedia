import { useTranslations } from "next-intl"

/**
 * The words for a ledger action («pay» → «Pagó»), one map for every screen that prints one: the case
 * log, Hacienda and Auditoría. An action the map does not know (a game-side code) comes back as it is.
 * `withdraw` on a wanted order is the Inspector closing it, not the reporter: pass `kind` for that.
 */
export function useAuditVerb() {
  const t = useTranslations("boletin.despacho.caso")
  return (action: string, kind?: string): string => {
    const key = kind === "buscado" && action === "withdraw" ? "withdrawOrder" : action
    return t.has(`audit.${key}`) ? t(`audit.${key}`) : action
  }
}
