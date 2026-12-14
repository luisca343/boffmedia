"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useAuditoria, useCenso, useCreateMulta, useMultas, useNormativa, useTesoreria } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Tesoreria } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { PAY_DAYS } from "../../_utils/cases"
import { gate } from "../../_utils/locks"
import { isReserved } from "../../_utils/personRef"
import { Button, Dialog, Empty, LoadError, MoneyField, PersonField, SelectField, Skeleton, TextField, Why } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"
import { DEP_INK } from "./CaseDetail"
import { PagoDialog } from "./PagoDialog"

/** The Normativa's fine cap and the shortest written reason the server accepts. Mirrors GOB_RULES. */
const FINE_MAX = 5000
const MIN_FINE_REASON = 6
const MOVEMENTS = 12
const INCOME_INK = DEP_INK.hacienda
const SPEND_INK = "#D7C7A1"

type Week = { start: string; income: number; expense: number }

/** The daily series grouped by week (Monday to Sunday), oldest first. */
export function weeksOf(series: Tesoreria["series"]): Week[] {
  const weeks = new Map<string, Week>()
  for (const p of series) {
    const d = new Date(`${p.label}T00:00:00Z`)
    if (Number.isNaN(d.getTime())) continue
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
    const start = d.toISOString().slice(0, 10)
    const w = weeks.get(start) ?? { start, income: 0, expense: 0 }
    w.income += p.ingreso
    w.expense += p.gasto
    weeks.set(start, w)
  }
  return [...weeks.values()].sort((a, b) => a.start.localeCompare(b.start))
}

/**
 * Despacho › Hacienda: the Treasury of Teras. Balance, income and spending of the period, a weekly
 * chart, spending by item, the latest movements and the unpaid fines (a link to Casos). «Emitir multa»
 * is for Agente and above; «Registrar pago» is the Alcalde's alone. Both lock offline and print their
 * reason beside the control. There are no taxes or fees anywhere on this screen.
 */
export function Hacienda() {
  const t = useTranslations("boletin.despacho.hacienda")
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const treasury = useTesoreria()
  const pending = useMultas({ status: "pending", pageSize: 500 })
  const movements = useAuditoria({ dep: "hacienda", source: "gobierno", pageSize: MOVEMENTS })

  const money = (n: number) => `${format.number(n)} ₽`
  const data = treasury.data
  const weeks = useMemo(() => weeksOf(data?.series ?? []), [data])
  const max = Math.max(1, ...weeks.map((w) => Math.max(w.income, w.expense)))
  const spendTotal = (data?.gastos ?? []).reduce((a, g) => a + g.amount, 0) || 1
  const fines = pending.data?.items ?? []
  const finesSum = fines.reduce((a, m) => a + m.amount, 0)

  const fineLock = gate(me, "multar", { offline: shell.offline, money: true })
  const fineWhy = lockText(fineLock)
  const payLock = gate(me, "tesoreria", { offline: shell.offline, money: true })
  const payWhy = lockText(payLock)
  const person = (uuid: string) => router.push(`${hrefOf("despacho/poblacion")}?id=${encodeURIComponent(uuid)}`)
  const day = (iso: string) => format.dateTime(new Date(`${iso}T00:00:00Z`), { day: "numeric", month: "short", timeZone: "UTC" })

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="top">
        <div className="gb-grow">
          <h1 className="h1">{t("title")}</h1>
          <p className="sub">{data ? t("sub", { days: data.days }) : t("subLoading")}</p>
        </div>
        <div className="inline-flex flex-col items-end gap-1">
          <Button icon="warn" disabled={fineLock.off} aria-describedby={fineWhy ? "gb-hc-fine-why" : undefined} onClick={() => shell.openDialog((close) => <FineDialog onClose={close} />)}>
            {t("fine")}
          </Button>
          {fineWhy && <Why id="gb-hc-fine-why">{fineWhy}</Why>}
        </div>
      </header>
      <div className="page scroll" style={{ paddingTop: 0 }}>
        <div className="in">
          {treasury.isLoading ? (
            <Skeleton />
          ) : treasury.isError || !data ? (
            <LoadError onRetry={() => void treasury.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />
          ) : (
            <>
              <div className="kpis">
                <div className="kpi">
                  <span className="kick">{t("kpi.balance")}</span>
                  <div className="num">{money(data.balance)}</div>
                  <div className="d">{t("kpi.balanceNote")}</div>
                </div>
                <div className="kpi">
                  <span className="kick">{t("kpi.income")}</span>
                  <div className="num">{money(data.ingresosMes)}</div>
                  <div className="d">{t("kpi.incomeNote", { days: data.days })}</div>
                </div>
                <div className="kpi">
                  <span className="kick">{t("kpi.spending")}</span>
                  <div className="num">{money(data.gastosMes)}</div>
                  <div className="d">{t("kpi.spendingNote", { days: data.days })}</div>
                </div>
                <div className="kpi">
                  <span className="kick">{t("kpi.fines")}</span>
                  <div className="num">{pending.isLoading || pending.isError ? "—" : money(finesSum)}</div>
                  <div className="d">
                    {pending.isError ? (
                      <button type="button" className="plink" onClick={() => void pending.refetch()}>
                        {t("kpi.finesRetry")}
                      </button>
                    ) : fines.length === 0 && !pending.isLoading ? (
                      t("kpi.finesNone")
                    ) : (
                      <button type="button" className="plink" onClick={() => router.push(hrefOf("despacho/casos"))}>
                        {t("kpi.finesLink", { count: fines.length, amount: money(finesSum) })}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="cols c21" style={{ marginTop: 22 }}>
                <section aria-label={t("chart.label")}>
                  <div className="hstack">
                    <span className="kick gb-grow">{t("chart.kicker")}</span>
                    {weeks.length > 0 && (
                      <span className="mut" style={{ fontSize: 12 }}>
                        {t("chart.max", { amount: money(max) })}
                      </span>
                    )}
                  </div>
                  {weeks.length === 0 ? (
                    <Empty title={t("chart.emptyTitle")} body={t("chart.emptyBody")} />
                  ) : (
                    <div className="tscroll">
                      <div style={{ display: "flex", gap: 14, minWidth: weeks.length * 64, marginTop: 12 }}>
                        {weeks.map((w) => (
                          <div key={w.start} style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, height: 140, borderBottom: "1px solid var(--i)" }} aria-hidden="true">
                              <span style={{ flex: 1, height: `${Math.round((w.income / max) * 100)}%`, background: INCOME_INK }} />
                              <span style={{ flex: 1, height: `${Math.round((w.expense / max) * 100)}%`, background: SPEND_INK }} />
                            </div>
                            <div className="gb-b" style={{ marginTop: 6, fontSize: 13 }}>
                              {t("chart.week", { date: day(w.start) })}
                            </div>
                            <div className="num" style={{ color: INCOME_INK, fontSize: 12.5 }}>
                              {t("chart.in", { amount: money(w.income) })}
                            </div>
                            <div className="num mut" style={{ fontSize: 12.5 }}>
                              {t("chart.out", { amount: money(w.expense) })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  {weeks.length > 0 && (
                    <div className="hstack mut" style={{ marginTop: 10, gap: 18, fontSize: 12.5 }}>
                      <span className="hstack" style={{ gap: 6 }}>
                        <i style={{ width: 10, height: 10, background: INCOME_INK, display: "inline-block" }} />
                        {t("chart.legendIn")}
                      </span>
                      <span className="hstack" style={{ gap: 6 }}>
                        <i style={{ width: 10, height: 10, background: SPEND_INK, display: "inline-block" }} />
                        {t("chart.legendOut")}
                      </span>
                    </div>
                  )}
                </section>

                <section className="colr" aria-label={t("items.label")}>
                  <div className="kick">{t("items.kicker")}</div>
                  {data.gastos.length === 0 ? (
                    <p className="mut" style={{ padding: "8px 0" }}>
                      {t("items.none", { days: data.days })}
                    </p>
                  ) : (
                    data.gastos.map((g) => (
                      <div key={g.concept} style={{ padding: "10px 0", borderBottom: "1px solid var(--h)" }}>
                        <div className="hstack">
                          <span className="gb-grow">{g.concept}</span>
                          <span className="num gb-b">{money(g.amount)}</span>
                        </div>
                        <div className="meter" style={{ marginTop: 6 }}>
                          <span style={{ width: `${Math.round((g.amount / spendTotal) * 100)}%` }} />
                        </div>
                      </div>
                    ))
                  )}
                </section>
              </div>

              <section style={{ marginTop: 26 }} aria-label={t("movements.label")}>
                <div className="hstack">
                  <span className="kick gb-grow">{t("movements.kicker")}</span>
                  <Button size="sm" icon="coin" disabled={payLock.off} aria-describedby={payWhy ? "gb-hc-pay-why" : undefined} onClick={() => shell.openDialog((close) => <PagoDialog balance={data.balance} onClose={close} />)}>
                    {t("pay")}
                  </Button>
                </div>
                {payWhy && (
                  <div style={{ margin: "8px 0" }}>
                    <Why id="gb-hc-pay-why">{payWhy}</Why>
                  </div>
                )}
                <p className="mut" style={{ fontSize: 13, margin: "6px 0 0" }}>
                  {t("movements.note")}
                </p>
                {movements.isLoading ? (
                  <Skeleton />
                ) : movements.isError ? (
                  <LoadError onRetry={() => void movements.refetch()} />
                ) : (movements.data?.items ?? []).length === 0 ? (
                  <Empty title={t("movements.emptyTitle")} body={t("movements.emptyBody")} />
                ) : (
                  <div className="tscroll">
                    <table className="tb" aria-label={t("movements.label")}>
                      <thead>
                        <tr>
                          <th scope="col" style={{ width: "20%" }}>
                            {t("movements.when")}
                          </th>
                          <th scope="col" style={{ width: "18%" }}>
                            {t("movements.action")}
                          </th>
                          <th scope="col" style={{ width: "36%" }}>
                            {t("movements.concept")}
                          </th>
                          <th scope="col" style={{ width: "26%" }}>
                            {t("movements.who")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(movements.data?.items ?? []).map((m) => (
                          <tr key={m.id}>
                            <td className="wn">{format.dateTime(new Date(m.createdAt), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                            <td>
                              <span className="mono" style={{ fontSize: 12.5 }}>
                                {m.action}
                              </span>
                            </td>
                            <td style={{ overflowWrap: "anywhere" }}>{m.target}</td>
                            <td>
                              {!m.actor ? (
                                <span className="mut">{t("movements.system")}</span>
                              ) : isReserved(m.actor) ? (
                                <span className="gb-b">{t("movements.reserved")}</span>
                              ) : (
                                <button type="button" className="plink gb-b" onClick={() => person(m.actor!.uuid)}>
                                  {m.actor.username}
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

/**
 * «Emitir multa» without a report: the person, an amount within the Normativa cap, an optional cited
 * article and a written reason. The issuing officer is the session's. Once it is emitted the dialog
 * closes with «Multa M-NNNN emitida».
 */
function FineDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("boletin.despacho.hacienda.fineDialog")
  const tf = useTranslations("boletin.despacho.dialogs.fine")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tl = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()
  const create = useCreateMulta()
  const normativa = useNormativa()
  const [query, setQuery] = useState("")
  const [term, setTerm] = useState("")
  const [person, setPerson] = useState<{ uuid: string; name: string } | null>(null)
  const [amount, setAmount] = useState("1000")
  const [article, setArticle] = useState("")
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<{ person?: string; amount?: string; reason?: string }>({})
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const id = setTimeout(() => setTerm(query.trim()), 250)
    return () => clearTimeout(id)
  }, [query])
  const census = useCenso({ search: term, pageSize: 6 }, { enabled: term.length >= 2 && !person })
  const results = term.length >= 2 ? (census.data?.items ?? []) : []
  const articles = (normativa.data?.titles ?? []).flatMap((x) => x.articles)
  const cited = articles.find((a) => a.number === article)
  const money = (n: number) => `${format.number(n)} ₽`
  const lock = gate(me, "multar", { offline: shell.offline, money: true })
  const lockWhy = lockText(lock)

  const submit = async () => {
    setError(null)
    const clean = amount.replace(/\s/g, "")
    const value = /^\d+$/.test(clean) ? Number(clean) : null
    const next: { person?: string; amount?: string; reason?: string } = {}
    if (!person) next.person = t("personRequired")
    if (value == null || value < 1 || value > FINE_MAX) next.amount = tf("amountInvalid", { max: FINE_MAX })
    if (reason.trim().length < MIN_FINE_REASON) next.reason = ts("short", { min: MIN_FINE_REASON })
    setErrors(next)
    if (!person || next.amount || next.reason || value == null) return
    try {
      const created = await create.mutateAsync({ playerUuid: person.uuid, amount: value, reason: reason.trim(), ...(article ? { article } : {}) })
      shell.flash(tl("fined", { fine: created.code, name: person.name, amount: money(value) }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, tf("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker")}
      title={t("title")}
      intro={tf("intro", { days: PAY_DAYS })}
      okLabel={tf("ok")}
      okTone="dan"
      busy={create.isPending}
      okDisabled={lock.off}
      okNote={lockWhy}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <PersonField
        label={t("personLabel")}
        selected={person?.name ?? null}
        query={query}
        onQueryChange={setQuery}
        results={results.map((r) => ({ name: r.username }))}
        onPick={(name) => {
          const hit = results.find((r) => r.username === name)
          if (hit) setPerson({ uuid: hit.uuid, name: hit.username })
        }}
        onClear={() => setPerson(null)}
        placeholder={t("personPlaceholder")}
        error={errors.person}
      />
      <MoneyField label={tf("amountLabel")} value={amount} onChange={setAmount} hint={tf("amountHint", { max: money(FINE_MAX) })} error={errors.amount} />
      <SelectField
        label={tf("articleLabel")}
        value={article}
        onChange={setArticle}
        disabled={articles.length === 0}
        hint={normativa.isError ? tf("articleFailed") : cited?.sanction ? tf("articleSanction", { sanction: cited.sanction }) : tf("articleHint")}
        options={[{ value: "", label: tf("articleNone") }, ...articles.map((a) => ({ value: a.number, label: tf("articleOption", { number: a.number, name: a.name }) }))]}
      />
      <TextField label={tf("reasonLabel")} value={reason} onChange={setReason} maxLength={255} error={errors.reason} />
    </Dialog>
  )
}
