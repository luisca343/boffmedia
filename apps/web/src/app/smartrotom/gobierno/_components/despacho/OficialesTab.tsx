"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useOficiales, useServicio, useSetOfficerRoles } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Oficial } from "../../_types"
import { GOBIERNO_ROOT, hrefOf } from "../../_utils/boletinNav"
import { RANK_KEY, badgeOf } from "../../_utils/format"
import { gate } from "../../_utils/locks"
import { Button, Dialog, Empty, GridHead, GridLine, Head, LoadError, PersonField, SegField, Skeleton, Why } from "../boletin"
import { useCensusSearch } from "../sede/ReportDialog"
import { useLockText, useShell } from "../shell/ShellContext"

/** The three ranks a person can be appointed to, lowest first. Every officer holds exactly one of these (plus, maybe, the base WINGULL2_GOBIERNO role). */
const RANK_ROLES = ["WINGULL2_AGENTE", "WINGULL2_INSPECTOR", "WINGULL2_ALCALDE"] as const
type RankRole = (typeof RANK_ROLES)[number]
const LEVEL: Record<string, number> = { WINGULL2_AGENTE: 1, WINGULL2_INSPECTOR: 2, WINGULL2_ALCALDE: 3 }
const COLUMNS = "minmax(0, 2fr) minmax(0, 1fr) 84px minmax(0, 1.4fr) auto"

const levelOf = (o: Oficial) => (o.rank ? (LEVEL[o.rank.role] ?? 1) : 1)

/** Every gobierno role the person holds, the base one last, so the title goes before the access. */
const heldRoles = (o: Oficial) => [...o.roles].sort((a, b) => Number(a === "WINGULL2_GOBIERNO") - Number(b === "WINGULL2_GOBIERNO"))

/**
 * Población › Oficiales: who carries a badge, at which rank, and who is on duty. The Alcalde appoints,
 * changes a rank or takes a badge away through the existing role routes; everyone else reads. Nobody
 * can take their own badge and the last Alcalde cannot go, so those controls are locked up front with
 * the server's own sentence, and the card below explains what each rank can do.
 */
export function OficialesTab() {
  const t = useTranslations("boletin.despacho.poblacion.oficiales")
  const tr = useTranslations("boletin.ranks")
  const router = useRouter()
  const shell = useShell()
  const lockText = useLockText()
  const { me, uuid } = useGobMe()
  const officers = useOficiales()
  const duty = useServicio()

  const list = useMemo(() => [...(officers.data ?? [])].sort((a, b) => levelOf(b) - levelOf(a) || a.username.localeCompare(b.username)), [officers.data])
  const alcaldes = list.filter((o) => o.rank?.role === "WINGULL2_ALCALDE").length
  const since = useMemo(() => new Map((duty.data?.officers ?? []).map((d) => [d.officer.uuid, d.since])), [duty.data])

  const appoint = gate(me, "nombrar", { offline: shell.offline, money: true })
  const appointWhy = lockText(appoint)

  if (officers.isLoading) return <Skeleton />
  if (officers.isError) return <LoadError onRetry={() => void officers.refetch()} onBack={() => router.push(GOBIERNO_ROOT)} />

  return (
    <div className="page scroll">
      <div className="in">
        <div className="hstack" style={{ alignItems: "flex-end" }}>
          <span className="kick gb-grow">{t("kicker", { count: list.length })}</span>
          <span className="inline-flex flex-col items-end gap-1">
            <Button tone="pri" size="sm" icon="plus" disabled={appoint.off} aria-describedby={appointWhy ? "gb-of-why" : undefined} onClick={() => shell.openDialog((close) => <AppointDialog officers={list} onClose={close} />)}>
              {t("appoint")}
            </Button>
            {appointWhy && <Why id="gb-of-why">{appointWhy}</Why>}
          </span>
        </div>

        {list.length === 0 ? (
          <Empty title={t("emptyTitle")} body={t("emptyBody")} />
        ) : (
          <div className="tscroll">
            <div style={{ minWidth: 760 }} role="table" aria-label={t("tableLabel")}>
              <GridHead columns={COLUMNS}>
                <span role="columnheader">{t("cols.officer")}</span>
                <span role="columnheader">{t("cols.rank")}</span>
                <span role="columnheader">{t("cols.badge")}</span>
                <span role="columnheader">{t("cols.duty")}</span>
                <span role="columnheader" className="sr-only">
                  {t("cols.actions")}
                </span>
              </GridHead>
              {list.map((o) => (
                <OfficerLine
                  key={o.uuid}
                  officer={o}
                  rankText={tr(o.rank ? RANK_KEY[o.rank.role] : "agente")}
                  since={since.get(o.uuid)}
                  isSelf={o.uuid === uuid}
                  lastAlcalde={o.rank?.role === "WINGULL2_ALCALDE" && alcaldes <= 1}
                  onOpen={() => router.push(`${hrefOf("registro")}?id=${encodeURIComponent(o.uuid)}`)}
                />
              ))}
            </div>
          </div>
        )}

        <RanksCard />
      </div>
    </div>
  )
}

function OfficerLine({
  officer: o,
  rankText,
  since,
  isSelf,
  lastAlcalde,
  onOpen,
}: {
  officer: Oficial
  rankText: string
  since: string | undefined
  isSelf: boolean
  lastAlcalde: boolean
  onOpen: () => void
}) {
  const t = useTranslations("boletin.despacho.poblacion.oficiales")
  const format = useFormatter()
  const shell = useShell()
  const lockText = useLockText()
  const { me } = useGobMe()

  const lock = (state: string | null) => {
    const l = gate(me, "nombrar", { offline: shell.offline, money: true, state })
    return { off: l.off, why: lockText(l) }
  }
  // The same sentences the server answers with, so the control is never lit only to be refused.
  const rank = lock(isSelf ? t("selfRank") : lastAlcalde ? t("lastAlcalde") : null)
  const remove = lock(isSelf ? t("selfBadge") : lastAlcalde ? t("lastAlcalde") : null)
  const whyId = `gb-of-${o.uuid}`

  return (
    <GridLine columns={COLUMNS} style={{ alignItems: "start" }}>
      <span className="hstack" style={{ gap: 10, minWidth: 0 }}>
        <Head name={o.username} size={32} />
        <button type="button" className="plink gb-b ell" onClick={onOpen}>
          {o.username}
        </button>
      </span>
      <span>{rankText}</span>
      <span className="mono">{badgeOf(o.userId, o.rank?.prefix ?? "G")}</span>
      <span className="mut" style={{ fontSize: 13.5 }}>
        {since ? t("onDutySince", { time: format.dateTime(new Date(since), { hour: "2-digit", minute: "2-digit" }) }) : t("offDuty")}
      </span>
      <span className="hstack" style={{ gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
        <span className="inline-flex flex-col items-start gap-1">
          <Button size="sm" disabled={rank.off} aria-describedby={rank.off && rank.why ? `${whyId}-rank` : undefined} onClick={() => shell.openDialog((close) => <RankDialog officer={o} onClose={close} />)}>
            {t("changeRank")}
          </Button>
          {rank.why && <Why id={`${whyId}-rank`}>{rank.why}</Why>}
        </span>
        <span className="inline-flex flex-col items-start gap-1">
          <Button size="sm" tone="dan" disabled={remove.off} aria-describedby={remove.off && remove.why ? `${whyId}-rm` : undefined} onClick={() => shell.openDialog((close) => <RemoveDialog officer={o} onClose={close} />)}>
            {t("removeBadge")}
          </Button>
          {remove.why && <Why id={`${whyId}-rm`}>{remove.why}</Why>}
        </span>
      </span>
    </GridLine>
  )
}

/** What each rank can do, from the rank table. Ranks add up: each includes the one below. */
function RanksCard() {
  const t = useTranslations("boletin.despacho.poblacion.oficiales.ranks")
  const ranks = ["agente", "inspector", "alcalde"] as const
  return (
    <section style={{ marginTop: 30 }} aria-label={t("title")}>
      <div className="kick">{t("title")}</div>
      <p className="mut" style={{ margin: "8px 0 14px" }}>
        {t("intro")}
      </p>
      <div className="cols c3" style={{ gap: 18 }}>
        {ranks.map((r) => (
          <section key={r} className="border border-[var(--i)] bg-[var(--p)] p-4">
            <h3 className="h3">{t(`${r}.name`)}</h3>
            {[1, 2, 3].map((n) => (t.has(`${r}.l${n}`) ? <p key={n} style={{ marginTop: 6 }}>{t(`${r}.l${n}`)}</p> : null))}
          </section>
        ))}
      </div>
    </section>
  )
}

const rankOptions = (label: (r: RankRole) => string) => RANK_ROLES.map((r) => ({ value: r, label: label(r) }))

/** «Nombrar oficial»: a person without a badge and one of the three ranks. The badge is derived, and the person sees Despacho at once. */
function AppointDialog({ officers, onClose }: { officers: Oficial[]; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.poblacion.dialogs.appoint")
  const tr = useTranslations("boletin.ranks")
  const shell = useShell()
  const set = useSetOfficerRoles()
  const [query, setQuery] = useState("")
  const [person, setPerson] = useState<{ uuid: string; name: string } | null>(null)
  const [role, setRole] = useState<string>("WINGULL2_AGENTE")
  const [personError, setPersonError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const census = useCensusSearch(query)
  const held = new Set(officers.map((o) => o.uuid))
  const results = (census.data?.items ?? []).filter((c) => !held.has(c.uuid))

  const submit = async () => {
    setError(null)
    if (!person) {
      setPersonError(t("personRequired"))
      return
    }
    setPersonError(null)
    try {
      await set.mutateAsync({ uuid: person.uuid, grant: role })
      shell.flash(t("flash", { name: person.name, rank: tr(RANK_KEY[role]) }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker")} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={set.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <PersonField
        label={t("person")}
        selected={person?.name ?? null}
        query={query}
        onQueryChange={setQuery}
        results={results.map((c) => ({ name: c.username }))}
        onPick={(name) => {
          const hit = results.find((c) => c.username === name)
          if (hit) setPerson({ uuid: hit.uuid, name: hit.username })
        }}
        onClear={() => setPerson(null)}
        placeholder={t("personPlaceholder")}
        hint={t("personHint")}
        error={personError}
      />
      <SegField label={t("rank")} value={role} onChange={setRole} options={rankOptions((r) => tr(RANK_KEY[r]))} />
    </Dialog>
  )
}

/** «Cambiar rango»: grants the new rank first, then lifts the old one, so a refusal never leaves the officer without a post. */
function RankDialog({ officer, onClose }: { officer: Oficial; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.poblacion.dialogs.rank")
  const tr = useTranslations("boletin.ranks")
  const shell = useShell()
  const set = useSetOfficerRoles()
  const current = officer.rank?.role ?? null
  const [role, setRole] = useState<string>(current ?? "WINGULL2_AGENTE")
  const [roleError, setRoleError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (role === current) {
      setRoleError(t("same"))
      return
    }
    setRoleError(null)
    const revoke = officer.roles.filter((r) => (RANK_ROLES as readonly string[]).includes(r) && r !== role)
    try {
      await set.mutateAsync({ uuid: officer.uuid, grant: role, revoke })
      shell.flash(t("flash", { name: officer.username, rank: tr(RANK_KEY[role]) }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker", { name: officer.username })} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={set.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <SegField label={t("rank")} value={role} onChange={setRole} options={rankOptions((r) => tr(RANK_KEY[r]))} error={roleError} />
    </Dialog>
  )
}

/** «Retirar la placa»: every gobierno role goes, and the officer is put off duty. Asks first: there is no undo. */
function RemoveDialog({ officer, onClose }: { officer: Oficial; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.poblacion.dialogs.remove")
  const shell = useShell()
  const set = useSetOfficerRoles()
  const [error, setError] = useState<string | null>(null)
  const badge = badgeOf(officer.userId, officer.rank?.prefix ?? "G")

  const submit = async () => {
    setError(null)
    try {
      await set.mutateAsync({ uuid: officer.uuid, revoke: heldRoles(officer) })
      shell.flash(t("flash", { badge, name: officer.username }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker", { name: officer.username })} title={t("title", { badge })} intro={t("intro")} okLabel={t("ok")} okTone="dan" busy={set.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      {null}
    </Dialog>
  )
}
