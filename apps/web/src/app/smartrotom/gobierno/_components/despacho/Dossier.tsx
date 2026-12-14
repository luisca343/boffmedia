"use client"

import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useCiudadano, useCreateBuscado, useCreateExpediente, useCreateMulta, useOficiales, useParcelas, useTesoreria } from "../../_hooks/queries"
import { useCases } from "../../_hooks/useCases"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Apelacion, Aviso, Buscado, Case, Denuncia, Expediente, Multa, Subasta } from "../../_types"
import { hrefOf } from "../../_utils/boletinNav"
import { PAY_DAYS } from "../../_utils/cases"
import { RANK_KEY, badgeOf, townName } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { BackButton, Button, DetailPane, Dialog, Facts, Head, LoadError, MoneyField, SegField, Section, Skeleton, Stamp, Tag, TextField, Why, type Tone } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"
import { statusKeyOf, toneOf, useCaseText } from "./CaseDetail"

export const STANDING_TONE: Record<string, Tone> = { bueno: "ok", observado: "pend", sancionado: "bad" }

const FINE_MAX = 5000
const MIN_FINE_REASON = 6
const MIN_WANTED_OFFENSE = 6
const MIN_FILE_TITLE = 6
const SEVERITIES = ["low", "medium", "high", "critical"] as const

type RoleKey = "reporter" | "accused" | "sanctioned" | "appellant" | "bidder" | "wanted" | "sender" | "subject" | "lead"

/**
 * The roles one person plays in one case. A report's reporter is left out when the reader is the
 * accused (the server masks it too): an officer under accusation never learns who reported.
 */
function rolesOf(c: Case, uuid: string, viewer: string | null): RoleKey[] {
  const out: RoleKey[] = []
  switch (c.kind) {
    case "denuncia": {
      const d = c.raw as Denuncia
      if (d.reporter?.uuid === uuid && d.accused?.uuid !== viewer) out.push("reporter")
      if (d.accused?.uuid === uuid) out.push("accused")
      break
    }
    case "multa":
      if ((c.raw as Multa).player.uuid === uuid) out.push("sanctioned")
      break
    case "apelacion":
      if ((c.raw as Apelacion).player.uuid === uuid) out.push("appellant")
      break
    case "subasta":
      if ((c.raw as Subasta).bidder?.uuid === uuid) out.push("bidder")
      break
    case "buscado":
      if ((c.raw as Buscado).player.uuid === uuid) out.push("wanted")
      break
    case "aviso":
      if ((c.raw as Aviso).reporter?.uuid === uuid) out.push("sender")
      break
    case "expediente": {
      const e = c.raw as Expediente
      if (e.subject.uuid === uuid) out.push("subject")
      if (e.lead?.uuid === uuid) out.push("lead")
      break
    }
  }
  return out
}

/**
 * Despacho › Población › Registro, the dossier of one person: civic standing, the post they hold, their
 * plots, what they owe, and every case they appear in with the role they play. Three actions
 * (fine, wanted order, file) sit under it, each gated by the rank table with its reason beside it.
 */
export function Dossier({ uuid, onBack }: { uuid: string; onBack: () => void }) {
  const t = useTranslations("boletin.despacho.poblacion.dossier")
  const tr = useTranslations("boletin.ranks")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.status")
  const tst = useTranslations("boletin.despacho.caso.standing")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me, uuid: viewer } = useGobMe()
  const person = useCiudadano(uuid)
  const officers = useOficiales()
  const plots = useParcelas({ pageSize: 500 })
  const all = useCases()
  const text = useCaseText(all.cases)

  const mine = useMemo(() => {
    const out: Array<{ c: Case; roles: RoleKey[] }> = []
    for (const c of all.cases) {
      const roles = rolesOf(c, uuid, viewer)
      if (roles.length > 0) out.push({ c, roles })
    }
    return out
  }, [all.cases, uuid, viewer])
  const debt = useMemo(
    () => mine.reduce((sum, { c }) => (c.kind === "multa" && (c.status === "pending" || c.status === "late") ? sum + (c.raw as Multa).amount : sum), 0),
    [mine],
  )
  // Totals come from the loaded cases only: when more exist, they are a floor, not the figure.
  const atLeast = (value: string) => (all.hasMore ? t("facts.atLeast", { value }) : value)
  const owed = useMemo(() => mine.filter(({ c }) => c.kind === "multa" && (c.status === "pending" || c.status === "late")).length, [mine])

  if (person.isLoading) {
    return (
      <main className="det">
        <Skeleton />
      </main>
    )
  }
  if (person.isError || !person.data) {
    return (
      <main className="det">
        <LoadError onRetry={() => void person.refetch()} onBack={onBack} />
      </main>
    )
  }

  const c = person.data
  const officer = officers.data?.find((o) => o.uuid === uuid)
  const own = (plots.data?.items ?? []).filter((p) => p.owner?.uuid === uuid)
  const money = (n: number) => `${format.number(n)} ₽`
  const post = officer ? t("post", { rank: tr(officer.rank ? RANK_KEY[officer.rank.role] : "agente"), badge: badgeOf(officer.userId, officer.rank?.prefix ?? "G") }) : t("noPost")

  const lock = (key: string) => {
    const l = gate(me, key, { offline: shell.offline, money: true })
    return { off: l.off, why: lockText(l) }
  }
  const actions = [
    {
      key: "fine",
      label: t("actions.fine"),
      tone: "pri" as const,
      ...lock("multar"),
      run: () => shell.openDialog((close) => <FineDialog person={{ uuid, name: c.username }} onClose={close} />),
    },
    {
      key: "wanted",
      label: t("actions.wanted"),
      tone: "dan" as const,
      ...lock("buscar"),
      run: () => shell.openDialog((close) => <WantedDialog person={{ uuid, name: c.username }} onClose={close} />),
    },
    {
      key: "file",
      label: t("actions.file"),
      tone: undefined,
      ...lock("expediente"),
      run: () =>
        shell.openDialog((close) => (
          <FileDialog
            person={{ uuid, name: c.username }}
            onClose={close}
            onDone={(code) => {
              shell.flash(tf("fileOpened", { code, name: c.username }))
              router.push(`${hrefOf("despacho/casos")}?id=${encodeURIComponent(code)}`)
            }}
          />
        )),
    },
  ]

  return (
    <DetailPane
      bar={
        <>
          {actions.map((a) => (
            <span key={a.key} className="inline-flex flex-col items-start gap-1">
              <Button tone={a.tone} disabled={a.off} aria-describedby={a.off && a.why ? `gb-pob-why-${a.key}` : undefined} onClick={a.run}>
                {a.label}
              </Button>
              {a.why && <Why id={`gb-pob-why-${a.key}`}>{a.why}</Why>}
            </span>
          ))}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <div className="hstack" style={{ alignItems: "flex-start", gap: 18 }}>
        <Head name={c.username} size={96} />
        <div className="gb-grow" style={{ minWidth: 0 }}>
          <Stamp tone={STANDING_TONE[c.standing] ?? "neu"}>{tst(c.standing)}</Stamp>
          <h2 className="h2" style={{ marginTop: 10 }}>
            {c.username}
          </h2>
          <p className="mut" style={{ marginTop: 4 }}>
            {post}
          </p>
        </div>
      </div>

      <div className="mt-4 border-t-2 border-[var(--i)]">
        <Facts
          items={[
            { label: t("facts.towns"), value: c.towns.length > 0 ? c.towns.map(townName).join(", ") : t("noTown") },
            { label: t("facts.plots"), value: String(c.parcelas) },
            { label: t("facts.debt"), value: all.isLoading ? "…" : atLeast(money(debt)) },
            { label: t("facts.pending"), value: all.isLoading ? "…" : atLeast(String(owed)) },
          ]}
        />
      </div>

      <Section kicker={t("plotsKicker")}>
        {plots.isLoading ? (
          <p className="mut">{t("loading")}</p>
        ) : own.length === 0 ? (
          <p className="mut">{t("noPlots")}</p>
        ) : (
          own.map((p) => (
            <button
              key={p.regionId}
              type="button"
              className="line"
              style={{ gridTemplateColumns: "minmax(0, 1fr) auto", width: "100%" }}
              onClick={() => router.push(`${hrefOf("despacho/catastro")}?tab=parcelas&id=${encodeURIComponent(p.regionId)}`)}
            >
              <span className="plink ell">{t("plotLabel", { number: p.number, town: townName(p.town) })}</span>
              <span className="mut" style={{ fontSize: 13 }}>
                {t("seeCatastro")}
              </span>
            </button>
          ))
        )}
      </Section>

      <Section kicker={t("casesKicker")}>
        {all.isLoading ? (
          <p className="mut">{t("loading")}</p>
        ) : all.isError ? (
          <LoadError onRetry={() => void all.refetch()} />
        ) : mine.length === 0 ? (
          <p className="mut">{t("noCases")}</p>
        ) : (
          <>
            {mine.map(({ c: k, roles }) => {
              const key = statusKeyOf(k)
              return (
                <button
                  key={k.key}
                  type="button"
                  className="line"
                  style={{ gridTemplateColumns: "72px minmax(0, 1fr) auto", width: "100%" }}
                  onClick={() => router.push(`${hrefOf("despacho/casos")}?id=${encodeURIComponent(k.code)}`)}
                >
                  <span className="mono gb-b" style={{ fontSize: 13 }}>
                    {k.code}
                  </span>
                  <span>
                    <span className="plink">{text.title(k)}</span>
                    <br />
                    <span className="mut" style={{ fontSize: 12.5 }}>
                      {tk(k.kind)} · {roles.map((r) => t(`roles.${r}`)).join(" · ")}
                    </span>
                  </span>
                  <Tag tone={toneOf(key)}>{ts(key)}</Tag>
                </button>
              )
            })}
            {all.hasMore && (
              <div style={{ paddingTop: 10 }}>
                <p className="mut">{t("moreCases")}</p>
              </div>
            )}
          </>
        )}
      </Section>
    </DetailPane>
  )
}

/** Whole, positive ₽ amount from what the officer typed; null when it is not one. */
function parseAmount(raw: string): number | null {
  const clean = raw.replace(/\s/g, "")
  return /^\d+$/.test(clean) ? Number(clean) : null
}

type Subject = { uuid: string; name: string }

/** «Emitir multa» from the dossier: no report behind it, so one server call, and the fine appears in the person's trámites at once. */
function FineDialog({ person, onClose }: { person: Subject; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.poblacion.dialogs.fine")
  const td = useTranslations("boletin.despacho.dialogs.fine")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const create = useCreateMulta()
  const [amount, setAmount] = useState("1000")
  const [reason, setReason] = useState("")
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({})
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    const value = parseAmount(amount)
    const next: { amount?: string; reason?: string } = {}
    if (value == null || value < 1 || value > FINE_MAX) next.amount = td("amountInvalid", { max: FINE_MAX })
    if (reason.trim().length < MIN_FINE_REASON) next.reason = ts("short", { min: MIN_FINE_REASON })
    setErrors(next)
    if (next.amount || next.reason || value == null) return
    try {
      const created = await create.mutateAsync({ playerUuid: person.uuid, amount: value, reason: reason.trim() })
      shell.flash(tf("fined", { fine: created.code, name: person.name, amount: `${format.number(value)} ₽` }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, td("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker")} title={td("title", { name: person.name })} intro={td("intro", { days: PAY_DAYS })} okLabel={td("ok")} okTone="dan" busy={create.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <MoneyField label={td("amountLabel")} value={amount} onChange={setAmount} hint={td("amountHint", { max: `${format.number(FINE_MAX)} ₽` })} error={errors.amount} />
      <TextField label={td("reasonLabel")} value={reason} onChange={setReason} maxLength={255} error={errors.reason} />
    </Dialog>
  )
}

/** «Busca y captura» from the dossier: severity, reward (checked against the Treasury) and the offence as the poster will read it. */
function WantedDialog({ person, onClose }: { person: Subject; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.poblacion.dialogs.wanted")
  const td = useTranslations("boletin.despacho.dialogs.wanted")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tc = useTranslations("boletin.despacho.caso")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const create = useCreateBuscado()
  const treasury = useTesoreria()
  const [severity, setSeverity] = useState<string>("medium")
  const [bounty, setBounty] = useState("2000")
  const [offense, setOffense] = useState("")
  const [seen, setSeen] = useState("")
  const [errors, setErrors] = useState<{ bounty?: string; offense?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const money = (n: number) => `${format.number(n)} ₽`
  const balance = treasury.data?.balance

  const submit = async () => {
    setError(null)
    const value = parseAmount(bounty)
    const next: { bounty?: string; offense?: string } = {}
    if (value == null) next.bounty = td("bountyInvalid")
    else if (balance != null && value > balance) next.bounty = td("bountyOver", { balance: money(balance) })
    if (offense.trim().length < MIN_WANTED_OFFENSE) next.offense = ts("short", { min: MIN_WANTED_OFFENSE })
    setErrors(next)
    if (next.bounty || next.offense || value == null) return
    try {
      const created = await create.mutateAsync({ playerUuid: person.uuid, severity, bounty: value, offense: offense.trim(), ...(seen.trim() && { lastSeen: seen.trim() }) })
      shell.flash(tf("wanted", { code: created.code, name: person.name }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, td("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker")} title={td("title", { name: person.name })} intro={td("intro")} okLabel={td("ok")} okTone="dan" busy={create.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <SegField label={td("severityLabel")} value={severity} onChange={setSeverity} options={SEVERITIES.map((s) => ({ value: s, label: tc(`severity.${s}`) }))} />
      <MoneyField label={td("bountyLabel")} value={bounty} onChange={setBounty} hint={balance != null ? td("bountyHint", { balance: money(balance) }) : undefined} error={errors.bounty} />
      <TextField label={td("offenseLabel")} value={offense} onChange={setOffense} maxLength={255} error={errors.offense} />
      <TextField label={td("seenLabel")} value={seen} onChange={setSeen} maxLength={128} placeholder={td("seenPlaceholder")} />
    </Dialog>
  )
}

/** «Abrir expediente» on this person: the subject and the severity. The lead is the session's officer. */
function FileDialog({ person, onClose, onDone }: { person: Subject; onClose: () => void; onDone: (code: string) => void }) {
  const t = useTranslations("boletin.despacho.dialogs.openFile")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tc = useTranslations("boletin.despacho.caso")
  const create = useCreateExpediente()
  const submitted = useRef(false)
  const [title, setTitle] = useState("")
  const [severity, setSeverity] = useState<string>("medium")
  const [titleError, setTitleError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (title.trim().length < MIN_FILE_TITLE) {
      setTitleError(ts("short", { min: MIN_FILE_TITLE }))
      return
    }
    setTitleError(null)
    if (submitted.current) return
    submitted.current = true
    try {
      const created = await create.mutateAsync({ title: title.trim(), subjectUuid: person.uuid, severity, dep: "justicia" })
      onDone(created.code)
      onClose()
    } catch (e) {
      submitted.current = false
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker")} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={create.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <p className="gb-b">{person.name}</p>
      <TextField label={t("titleLabel")} value={title} onChange={setTitle} maxLength={255} placeholder={t("titlePlaceholder")} error={titleError} />
      <SegField label={t("severityLabel")} value={severity} onChange={setSeverity} options={SEVERITIES.map((s) => ({ value: s, label: tc(`severity.${s}`) }))} />
    </Dialog>
  )
}

