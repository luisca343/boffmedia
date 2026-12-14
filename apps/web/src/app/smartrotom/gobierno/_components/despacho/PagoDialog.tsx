"use client"

import { useEffect, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useCenso, useCreatePago } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import { gate } from "../../_utils/locks"
import { Dialog, MoneyField, PersonField, TextField } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"

const MIN_CONCEPT = 4
const MAX_AMOUNT = 2_000_000_000

/** One id per payment attempt. `randomUUID` needs a secure context, so a v4 from `getRandomValues` stands in. */
function newRequestKey(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

/** Whole, positive ₽ amount from what the Alcalde typed; null when it is not one. */
function parseAmount(raw: string): number | null {
  const clean = raw.replace(/\s/g, "")
  return /^\d+$/.test(clean) ? Number(clean) : null
}

/**
 * «Registrar un pago»: the Alcalde pays a player out of the Treasury. The payee is picked from the
 * census; the concept is at least 4 characters and the amount a whole ₽ amount above zero that the
 * Treasury covers, with the balance after printed beside the field. The request key is made once when
 * the dialog opens and reused on every retry, so a repeat after a lost answer cannot pay twice. It is
 * locked offline (with the reason beside the button); a refusal shows the server's own sentence.
 */
export function PagoDialog({ balance, onClose }: { balance: number; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.hacienda.pago")
  const format = useFormatter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const create = useCreatePago()
  const [requestKey] = useState(newRequestKey)
  const [query, setQuery] = useState("")
  const [term, setTerm] = useState("")
  const [payee, setPayee] = useState<{ uuid: string; name: string } | null>(null)
  const [concept, setConcept] = useState("")
  const [amount, setAmount] = useState("")
  const [errors, setErrors] = useState<{ payee?: string; concept?: string; amount?: string }>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setTerm(query.trim()), 250)
    return () => clearTimeout(id)
  }, [query])
  const census = useCenso({ search: term, pageSize: 6 }, { enabled: term.length >= 2 && !payee })
  const results = term.length >= 2 ? (census.data?.items ?? []) : []

  const money = (n: number) => `${format.number(n)} ₽`
  const lock = gate(me, "tesoreria", { offline: shell.offline, money: true })
  const lockWhy = lockText(lock)
  const value = parseAmount(amount)
  const hint = value != null && value > 0 ? t("balanceAfter", { balance: money(balance), after: money(balance - value) }) : t("balance", { balance: money(balance) })

  const submit = async () => {
    setError(null)
    const next: { payee?: string; concept?: string; amount?: string } = {}
    if (!payee) next.payee = t("payeeRequired")
    if (concept.trim().length < MIN_CONCEPT) next.concept = t("conceptShort", { min: MIN_CONCEPT })
    if (value == null || value < 1 || value > MAX_AMOUNT) next.amount = t("amountInvalid")
    else if (value > balance) next.amount = t("amountOver", { balance: money(balance) })
    setErrors(next)
    if (!payee || next.concept || next.amount || value == null) return
    try {
      const paid = await create.mutateAsync({ payeeUuid: payee.uuid, concept: concept.trim(), amount: value, requestKey })
      shell.flash(t("flash", { amount: money(paid.amount), name: paid.payee.username, balance: money(paid.balanceAfter) }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker")}
      title={t("title")}
      intro={t("intro")}
      okLabel={t("ok")}
      busy={create.isPending}
      okDisabled={lock.off}
      okNote={lockWhy}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <PersonField
        label={t("payeeLabel")}
        selected={payee?.name ?? null}
        query={query}
        onQueryChange={setQuery}
        results={results.map((r) => ({ name: r.username }))}
        onPick={(name) => {
          const hit = results.find((r) => r.username === name)
          if (hit) setPayee({ uuid: hit.uuid, name: hit.username })
        }}
        onClear={() => setPayee(null)}
        placeholder={t("payeePlaceholder")}
        error={errors.payee}
      />
      <TextField label={t("conceptLabel")} value={concept} onChange={setConcept} maxLength={255} placeholder={t("conceptPlaceholder")} error={errors.concept} />
      <MoneyField label={t("amountLabel")} value={amount} onChange={setAmount} hint={hint} error={errors.amount} />
    </Dialog>
  )
}
