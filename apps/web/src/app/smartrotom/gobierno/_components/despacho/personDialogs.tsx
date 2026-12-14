"use client"

import { useEffect, useRef, useState } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useCenso, useCreateBuscado, useCreateMulta, useNormativa, useResolveDenuncia, useTesoreria } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Denuncia } from "../../_types"
import { PAY_DAYS } from "../../_utils/cases"
import { gate } from "../../_utils/locks"
import { parseAmount } from "../../_utils/subastas"
import { Dialog, MoneyField, PersonField, SegField, SelectField, TextField } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"

/** The Normativa's fine cap and the shortest written reasons the server accepts. Mirrors GOB_RULES. */
export const FINE_MAX = 5000
export const MIN_FINE_REASON = 6
export const MIN_WANTED_OFFENSE = 6
export const SEVERITIES = ["low", "medium", "high", "critical"] as const

export type Subject = { uuid: string; name: string }

/** Census search for a person: waits for two letters and a pause in typing. */
function useDebounced(text: string) {
  const [term, setTerm] = useState("")
  useEffect(() => {
    const id = setTimeout(() => setTerm(text.trim()), 250)
    return () => clearTimeout(id)
  }, [text])
  return term
}

/**
 * «Emitir multa», one form for every place that fines. With a `denuncia` the report closes as
 * «Multa M-NNNN emitida» (two server calls: once the fine exists a retry only closes the report, so it
 * can never issue a second fine). With a `subject` and no report it is one call; with neither, the
 * officer picks the person from the census. The amount starts empty: a fine moves a citizen's money.
 */
export function FineDialog({
  subject,
  denuncia,
  kicker,
  title,
  onClose,
}: {
  subject?: Subject
  denuncia?: Denuncia
  kicker: string
  title?: string
  onClose: () => void
}) {
  const t = useTranslations("boletin.despacho.dialogs.fine")
  const tp = useTranslations("boletin.despacho.hacienda.fineDialog")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const createMulta = useCreateMulta()
  const resolve = useResolveDenuncia()
  const normativa = useNormativa()
  const issued = useRef<{ code: string; amount: number; reason: string } | null>(null)
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState<Subject | null>(null)
  const [amount, setAmount] = useState("")
  const [reason, setReason] = useState("")
  const [article, setArticle] = useState("")
  const [errors, setErrors] = useState<{ person?: string; amount?: string; reason?: string }>({})
  const [error, setError] = useState<string | null>(null)

  const person = subject ?? picked
  const term = useDebounced(query)
  const census = useCenso({ search: term, pageSize: 6 }, { enabled: !subject && term.length >= 2 && !picked })
  const results = !subject && term.length >= 2 ? (census.data?.items ?? []) : []
  const articles = (normativa.data?.titles ?? []).flatMap((x) => x.articles)
  const cited = articles.find((a) => a.number === article)
  const money = (n: number) => `${format.number(n)} ₽`
  const lock = gate(me, "multar", { offline: shell.offline, money: true })
  const lockWhy = lockText(lock)
  const locked = issued.current != null

  const submit = async () => {
    setError(null)
    const value = parseAmount(amount)
    const next: { person?: string; amount?: string; reason?: string } = {}
    if (!issued.current) {
      if (!person) next.person = tp("personRequired")
      if (value == null || value < 1 || value > FINE_MAX) next.amount = t("amountInvalid", { max: FINE_MAX })
      if (reason.trim().length < MIN_FINE_REASON) next.reason = ts("short", { min: MIN_FINE_REASON })
    }
    setErrors(next)
    if (next.person || next.amount || next.reason || !person) return

    if (!issued.current) {
      try {
        const created = await createMulta.mutateAsync({
          playerUuid: person.uuid,
          amount: value,
          reason: reason.trim(),
          ...(denuncia ? { denunciaId: denuncia.id } : {}),
          ...(article ? { article } : {}),
        })
        issued.current = { code: created.code, amount: value as number, reason: reason.trim() }
      } catch (e) {
        setError(userMessageFrom(e, t("failed")))
        return
      }
    }
    const fine = issued.current
    if (!denuncia) {
      shell.flash(tf("fined", { fine: fine.code, name: person.name, amount: money(fine.amount) }))
      onClose()
      return
    }
    try {
      await resolve.mutateAsync({ id: denuncia.id, status: "resolved", resolution: t("resolution", { code: fine.code, reason: fine.reason }) })
      shell.flash(tf("fined", { fine: fine.code, name: person.name, amount: money(fine.amount) }))
      onClose()
    } catch {
      setError(t("closeFailed", { code: fine.code }))
    }
  }

  return (
    <Dialog
      kicker={kicker}
      title={title ?? t("title", { name: person?.name ?? "—" })}
      intro={t("intro", { days: PAY_DAYS })}
      okLabel={t("ok")}
      okTone="dan"
      busy={createMulta.isPending || resolve.isPending}
      okDisabled={lock.off}
      okNote={lockWhy}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      {!subject && (
        <PersonField
          label={tp("personLabel")}
          selected={picked?.name ?? null}
          query={query}
          onQueryChange={setQuery}
          results={results.map((r) => ({ name: r.username }))}
          onPick={(name) => {
            const hit = results.find((r) => r.username === name)
            if (hit) setPicked({ uuid: hit.uuid, name: hit.username })
          }}
          onClear={() => setPicked(null)}
          placeholder={tp("personPlaceholder")}
          error={errors.person}
        />
      )}
      <MoneyField
        label={t("amountLabel")}
        value={amount}
        onChange={setAmount}
        hint={t("amountHint", { max: money(FINE_MAX) })}
        error={errors.amount}
        disabled={locked}
      />
      <SelectField
        label={t("articleLabel")}
        value={article}
        onChange={setArticle}
        disabled={locked || articles.length === 0}
        hint={normativa.isError ? t("articleFailed") : cited?.sanction ? t("articleSanction", { sanction: cited.sanction }) : t("articleHint")}
        options={[{ value: "", label: t("articleNone") }, ...articles.map((a) => ({ value: a.number, label: t("articleOption", { number: a.number, name: a.name }) }))]}
      />
      <TextField label={t("reasonLabel")} value={reason} onChange={setReason} maxLength={255} error={errors.reason} disabled={locked} />
    </Dialog>
  )
}

/**
 * «Busca y captura»: severity, reward (checked against what the Treasury holds, moved only when a
 * capture is confirmed) and the offence as the poster will read it. With a `denuncia` the report then
 * closes as «Escalada a busca y captura (B-…)»; a retry after a failure on that second call never
 * publishes a second order.
 */
export function WantedDialog({ subject, denuncia, kicker, onClose }: { subject: Subject; denuncia?: Denuncia; kicker: string; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.wanted")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tc = useTranslations("boletin.despacho.caso")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const createBuscado = useCreateBuscado()
  const resolve = useResolveDenuncia()
  const treasury = useTesoreria()
  const published = useRef<string | null>(null)
  const [severity, setSeverity] = useState<string>("medium")
  const [bounty, setBounty] = useState("2000")
  const [offense, setOffense] = useState("")
  const [seen, setSeen] = useState(denuncia?.town ? denuncia.town.replace(/_/g, " ") : "")
  const [errors, setErrors] = useState<{ bounty?: string; offense?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const money = (n: number) => `${format.number(n)} ₽`
  const balance = treasury.data?.balance
  const locked = published.current != null

  const submit = async () => {
    setError(null)
    const value = parseAmount(bounty)
    const next: { bounty?: string; offense?: string } = {}
    if (!published.current) {
      if (value == null) next.bounty = t("bountyInvalid")
      else if (balance != null && value > balance) next.bounty = t("bountyOver", { balance: money(balance) })
      if (offense.trim().length < MIN_WANTED_OFFENSE) next.offense = ts("short", { min: MIN_WANTED_OFFENSE })
    }
    setErrors(next)
    if (next.bounty || next.offense) return

    if (!published.current) {
      try {
        const created = await createBuscado.mutateAsync({
          playerUuid: subject.uuid,
          severity,
          bounty: value,
          offense: offense.trim(),
          ...(seen.trim() && { lastSeen: seen.trim() }),
        })
        published.current = created.code
      } catch (e) {
        setError(userMessageFrom(e, t("failed")))
        return
      }
    }
    const code = published.current
    if (!denuncia) {
      shell.flash(tf("wanted", { code, name: subject.name }))
      onClose()
      return
    }
    try {
      await resolve.mutateAsync({ id: denuncia.id, status: "resolved", resolution: t("resolution", { code }) })
      shell.flash(tf("wanted", { code, name: subject.name }))
      onClose()
    } catch {
      setError(t("closeFailed", { code }))
    }
  }

  return (
    <Dialog
      kicker={kicker}
      title={t("title", { name: subject.name })}
      intro={t("intro")}
      okLabel={t("ok")}
      okTone="dan"
      busy={createBuscado.isPending || resolve.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <SegField label={t("severityLabel")} value={severity} onChange={setSeverity} options={SEVERITIES.map((s) => ({ value: s, label: tc(`severity.${s}`) }))} />
      <MoneyField
        label={t("bountyLabel")}
        value={bounty}
        onChange={setBounty}
        hint={balance != null ? t("bountyHint", { balance: money(balance) }) : undefined}
        error={errors.bounty}
        disabled={locked}
      />
      <TextField label={t("offenseLabel")} value={offense} onChange={setOffense} maxLength={255} error={errors.offense} disabled={locked} />
      <TextField label={t("seenLabel")} value={seen} onChange={setSeen} maxLength={128} placeholder={t("seenPlaceholder")} disabled={locked} />
    </Dialog>
  )
}
