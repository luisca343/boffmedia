"use client"

import { useEffect, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useGobMe } from "../../_hooks/useGobMe"
import { usePayMulta } from "../../_hooks/queries"
import type { TramiteMulta } from "../../_types"
import { Dialog, InfoField } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"

/**
 * Pay one fine out of the player's own Starbank account. It shows the amount, the balance and the
 * balance after, and says why it cannot be pressed when it cannot: not enough money (with how much
 * is missing), no linked account, or the server unreachable. The only charge path is the existing
 * pay endpoint; the dialog never computes or sends an amount, the server charges the fine's own.
 */
export function PayFineDialog({ multa, onClose, onPaid }: { multa: TramiteMulta; onClose: () => void; onPaid: () => void }) {
  const t = useTranslations("boletin.sede.pay")
  const format = useFormatter()
  const lockText = useLockText()
  const { offline } = useShell()
  const { me, balance, refetch } = useGobMe()
  const pay = usePayMulta()
  const [error, setError] = useState<string | null>(null)
  const money = (n: number) => `${format.number(n)} ₽`

  // The balance can be a few minutes old: ask again before showing what is left after paying.
  useEffect(() => {
    void refetch()
  }, [])

  const lock = citizenLock(me, { offline, money: true })
  const loaded = me !== undefined
  const short = loaded && balance < multa.amount
  const note = lock.off ? lockText(lock) : short ? t("short", { amount: money(multa.amount - balance) }) : null

  const submit = async () => {
    setError(null)
    try {
      await pay.mutateAsync(multa.id)
      onPaid()
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: multa.code })}
      title={t("title")}
      intro={t("intro")}
      okLabel={t("ok", { amount: money(multa.amount) })}
      okTone="civ"
      okDisabled={!loaded || lock.off || short}
      okNote={note}
      busy={pay.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("amount")}>{money(multa.amount)}</InfoField>
      <InfoField label={t("balance")}>{loaded ? money(balance) : "—"}</InfoField>
      <InfoField label={t("after")}>{!loaded ? "—" : short ? t("notEnough") : money(balance - multa.amount)}</InfoField>
    </Dialog>
  )
}
