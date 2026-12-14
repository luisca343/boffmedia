"use client"

import { useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useCiudadano, useCreateExpediente, useOficiales, useParcelas } from "../../_hooks/queries"
import { useCases } from "../../_hooks/useCases"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Apelacion, Aviso, Buscado, Case, Denuncia, Expediente, Multa, Subasta } from "../../_types"
import { hrefOf } from "../../_utils/boletinNav"
import { RANK_KEY, badgeOf, townName } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { BackButton, Button, DetailPane, Dialog, Facts, Head, LoadError, SegField, Section, Skeleton, Stamp, Tag, TextField, Why, type Tone } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"
import { statusKeyOf, toneOf, useCaseText } from "./CaseDetail"
import { FineDialog, SEVERITIES, WantedDialog, type Subject } from "./personDialogs"

export const STANDING_TONE: Record<string, Tone> = { bueno: "ok", observado: "pend", sancionado: "bad" }

const MIN_FILE_TITLE = 6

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
  const tp = useTranslations("boletin.despacho.poblacion")
  const tr = useTranslations("boletin.ranks")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.status")
  const tst = useTranslations("boletin.despacho.caso.standing")
  const tf = useTranslations("boletin.despacho.flash")
  const tst2 = useTranslations("boletin.states")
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
  const post = officers.isError ? t("postFailed") : officer ? t("post", { rank: tr(officer.rank ? RANK_KEY[officer.rank.role] : "agente"), badge: badgeOf(officer.userId, officer.rank?.prefix ?? "G") }) : t("noPost")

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
      run: () => shell.openDialog((close) => <FineDialog subject={{ uuid, name: c.username }} kicker={tp("dialogs.fine.kicker")} onClose={close} />),
    },
    {
      key: "wanted",
      label: t("actions.wanted"),
      tone: "dan" as const,
      ...lock("buscar"),
      run: () => shell.openDialog((close) => <WantedDialog subject={{ uuid, name: c.username }} kicker={tp("dialogs.wanted.kicker")} onClose={close} />),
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
        ) : plots.isError ? (
          <div className="hstack" role="alert" style={{ gap: 12, flexWrap: "wrap" }}>
            <span style={{ color: "var(--bad)" }}>{t("plotsFailed")}</span>
            <Button size="sm" onClick={() => void plots.refetch()}>
              {tst2("retry")}
            </Button>
          </div>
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

