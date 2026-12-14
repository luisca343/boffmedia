"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { useAuditoria, useCiudadano, useExpediente, useNotas } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Apelacion, Aviso, Buscado, Case, CaseDep, Denuncia, Expediente, Multa, PlayerRef, Subasta } from "../../_types"
import { hrefOf } from "../../_utils/boletinNav"
import { casesOfPerson } from "../../_utils/cases"
import { townName } from "../../_utils/format"
import { isReserved, nameOf } from "../../_utils/personRef"
import { BackButton, Button, DetailPane, Facts, Parties, Section, Stamp, Tag, Timeline, Why, type Party, type TimelineEntry, type Tone } from "../boletin"
import { ArticleLink } from "../sede/ArticleLink"
import { outcomeText } from "../sede/outcomeText"
import { useLockText } from "../shell/ShellContext"
import { useAuditVerb } from "./auditVerb"
import { useCaseActions } from "./caseActions"

/** Department inks: the kit's `--dep-*` custom properties (set on `.gb-app`), so no hex lives in the screens. */
export const DEP_INK: Record<CaseDep, string> = {
  seguridad: "var(--dep-seguridad)",
  justicia: "var(--dep-justicia)",
  urbanismo: "var(--dep-urbanismo)",
  hacienda: "var(--dep-hacienda)",
  poblacion: "var(--dep-poblacion)",
}

const TONE: Record<string, Tone> = {
  pending: "pend",
  reviewing: "live",
  resolved: "ok",
  dismissed: "neu",
  late: "bad",
  paid: "ok",
  cancelled: "neu",
  appealed: "live",
  upheld: "neu",
  overturned: "ok",
  live: "live",
  closed: "neu",
  active: "bad",
  captured: "ok",
  withdrawn: "neu",
  open: "live",
  shut: "neu",
}

/** The key under `boletin.status` for a case: an expediente reads Abierto/Cerrado; every other kind is its own status word. */
export function statusKeyOf(c: Pick<Case, "kind" | "status">): string {
  if (c.kind === "expediente") return c.status === "closed" ? "shut" : "open"
  return c.status
}

export const toneOf = (statusKey: string): Tone => TONE[statusKey] ?? "neu"

const ms = (v: string | Date | null | undefined): number => (v ? new Date(v).getTime() : Number.NaN)

/** The first line of a report's story, trimmed: the title of a denuncia. */
function firstLine(text: string, max = 90): string {
  const line = text.trim().split(/\r?\n/)[0] ?? ""
  return line.length > max ? `${line.slice(0, max - 1).trimEnd()}…` : line
}

/**
 * What a case row says about itself: title, meta line and waiting time. Shared by Bandeja and
 * Casos so both lists read the same. `cases` lets an appeal find its fine.
 */
export function useCaseText(cases: readonly Case[]) {
  const t = useTranslations("boletin.despacho.caso")
  const format = useFormatter()
  const { uuid } = useGobMe()
  const money = (n: number) => `${format.number(n)} ₽`
  const day = (v: string | Date) => format.dateTime(new Date(v), { day: "numeric", month: "short" })
  const multaOf = (id: number): Multa | null => (cases.find((c) => c.kind === "multa" && c.id === id)?.raw as Multa | undefined) ?? null

  /** A report never shows its reporter to the person it accuses, even when that person is staff. */
  const reporterHidden = (d: Denuncia) => Boolean(uuid && d.accused?.uuid === uuid)

  const title = (c: Case): string => {
    switch (c.kind) {
      case "denuncia":
        return firstLine((c.raw as Denuncia).description)
      case "multa": {
        const m = c.raw as Multa
        return t("title.multa", { amount: money(m.amount), reason: m.reason })
      }
      case "apelacion": {
        const a = c.raw as Apelacion
        return t("title.apelacion", { code: multaOf(a.multaId)?.code ?? a.multa?.code ?? "—" })
      }
      case "subasta": {
        const s = c.raw as Subasta
        return t("title.subasta", { number: s.number, town: townName(s.town) })
      }
      case "buscado":
        return t("title.buscado", { name: (c.raw as Buscado).player.username })
      case "aviso":
        return t("title.aviso", { place: (c.raw as Aviso).place })
      default:
        return c.title
    }
  }

  const meta = (c: Case): string => {
    switch (c.kind) {
      case "denuncia": {
        const d = c.raw as Denuncia
        const who = d.accused ? t("meta.against", { name: d.accused.username }) : t("meta.unidentified")
        return reporterHidden(d) ? who : `${who} · ${t("meta.reportedBy", { name: d.reporter.username })}`
      }
      case "multa": {
        const m = c.raw as Multa
        const name = m.player.username
        const due = m.expiresAt ? new Date(m.expiresAt) : null
        if (m.status === "paid") return t("meta.multaPaid", { name, date: day(m.paidAt ?? m.createdAt) })
        if (m.status === "cancelled") return t("meta.multaCancelled", { name })
        if (m.status === "appealed") return t("meta.multaAppealed", { name })
        if (!due) return t("meta.multaNoDue", { name })
        return t(c.status === "late" ? "meta.multaLate" : "meta.multaDue", { name, date: day(due) })
      }
      case "apelacion": {
        const a = c.raw as Apelacion
        const m = multaOf(a.multaId) ?? a.multa ?? null
        const name = a.player.username
        if (!m) return name
        return t(m.paidAt ? "meta.apelacionPaid" : "meta.apelacion", { name, amount: money(m.amount) })
      }
      case "subasta": {
        const s = c.raw as Subasta
        return s.bids > 0
          ? t("meta.subastaBid", { amount: money(s.currentBid), date: day(s.endsAt) })
          : t("meta.subastaNone", { amount: money(s.startBid) })
      }
      case "buscado": {
        const b = c.raw as Buscado
        return t("meta.buscado", { offense: b.offense, amount: money(b.bounty) })
      }
      case "aviso": {
        const v = c.raw as Aviso
        return t("meta.aviso", { order: v.buscadoCode, name: nameOf(v.reporter, t("reserved")) })
      }
      case "expediente":
        return t("meta.expediente", { name: (c.raw as Expediente).lead.username })
      default:
        return ""
    }
  }

  /** How long an open case has waited, as the locale says it («hace 3 días»). */
  const wait = (c: Case): string | undefined => {
    if (!c.open) return undefined
    const at = Date.parse(c.createdAt)
    return Number.isNaN(at) ? undefined : format.relativeTime(new Date(at))
  }

  return { title, meta, wait, reporterHidden, money, multaOf }
}

type Entry = Omit<TimelineEntry, "id"> & { at: number }

/**
 * One case, read from top to bottom: kind and department ink, the people with their standing, the
 * facts, the citizen's own words, the decision, linked cases and the log built from the record's
 * own timestamps plus the audit rows that name its code. Actions live in the bar; a locked one
 * stays visible and prints its reason beside it. The reporter appears here for staff only.
 */
export function CaseDetail({
  item,
  cases,
  onSelect,
  onBack,
}: {
  item: Case
  cases: readonly Case[]
  onSelect: (code: string) => void
  onBack: () => void
}) {
  const t = useTranslations("boletin.despacho.caso")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.status")
  const td = useTranslations("boletin.despacho.deps")
  const tc = useTranslations("boletin.sede.report.categories")
  const tsb = useTranslations("boletin.sede.sebusca")
  const tStates = useTranslations("boletin.states")
  const verbOf = useAuditVerb()
  const format = useFormatter()
  const router = useRouter()
  const lockText = useLockText()
  const text = useCaseText(cases)
  const { money, multaOf } = text
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLSpanElement>(null)

  // «Más» (in-game, short window) closes on Escape, on a click outside and when focus leaves it, and
  // Escape hands focus back to its button.
  useEffect(() => {
    if (!moreOpen) return
    const onDown = (e: MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.stopPropagation()
      setMoreOpen(false)
      moreRef.current?.querySelector<HTMLButtonElement>("button.more")?.focus()
    }
    document.addEventListener("mousedown", onDown)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDown)
      document.removeEventListener("keydown", onKey)
    }
  }, [moreOpen])

  const file = useExpediente(item.kind === "expediente" ? item.id : null)
  const audit = useAuditoria({ ref: item.code, pageSize: 50 })
  // An expediente keeps its own diligencias as events; an «aviso» carries its own text and resolution, no notes.
  const notas = useNotas(item.kind, item.id, item.kind !== "expediente" && item.kind !== "aviso")
  const { actions, note } = useCaseActions(item, cases)
  // The log is built from three reads. When one fails the case would look shorter than it is, so say so.
  const logFailed = file.isError || audit.isError || notas.isError
  const logLoading = file.isLoading || audit.isLoading || notas.isLoading
  const retryLog = () => {
    if (file.isError) void file.refetch()
    if (audit.isError) void audit.refetch()
    if (notas.isError) void notas.refetch()
  }

  const statusKey = statusKeyOf(item)
  const day = (v: string | Date) => format.dateTime(new Date(v), { day: "numeric", month: "long", year: "numeric" })
  const stamp = (v: string | Date) => format.dateTime(new Date(v), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  const sys = t("system")

  // The people, then the two whose civic standing staff read (the citizen side of the case).
  let people: Array<{ role: string; ref: PlayerRef | null; note?: string; standing?: boolean; empty?: string }> = []
  let facts: Array<{ label: string; value: ReactNode }> = []
  let bodyLabel = t(`bodyLabel.${item.kind}`)
  let body = item.title
  let decision: string | null = null
  let outcome: string | null = null
  const bids: Array<{ id: string; when: string; who: string; amount: string }> = []
  const links: Case[] = []
  const entries: Entry[] = []
  const add = (v: string | Date | null | undefined, who: string, line: string) => {
    if (v) entries.push({ at: ms(v), when: stamp(v), who, text: line })
  }
  const link = (c: Case | undefined) => {
    if (c && c.key !== item.key && !links.some((l) => l.key === c.key)) links.push(c)
  }

  if (item.kind === "denuncia") {
    const d = item.raw as Denuncia
    const hidden = text.reporterHidden(d)
    people = [
      ...(hidden ? [] : [{ role: t("parties.reporter"), ref: d.reporter, standing: true }]),
      { role: t("parties.accused"), ref: d.accused, standing: true, empty: t("unknownAccused") },
    ]
    facts = [
      { label: t("facts.category"), value: tc.has(d.category) ? tc(d.category) : d.category },
      { label: t("facts.place"), value: d.town ? `${townName(d.town)}${d.plotNumber != null ? `, ${t("plot", { number: d.plotNumber })}` : ""}` : t("placeNone") },
      { label: t("facts.filed"), value: day(d.createdAt) },
    ]
    body = d.description
    decision = d.resolution ?? null
    add(d.createdAt, hidden ? t("reserved") : d.reporter.username, t("log.reported"))
    // A withdrawal has no resolver on the server; any resolver that is the reporter stays reserved too.
    const resolver = d.resolvedBy && hidden && d.resolvedBy.uuid === d.reporter.uuid ? t("reserved") : (d.resolvedBy ? nameOf(d.resolvedBy, t("reserved")) : sys)
    add(d.resolvedAt, resolver, t(d.status === "dismissed" ? "log.dismissed" : "log.resolved"))
    for (const c of cases) if (c.kind === "multa" && (c.raw as Multa).denunciaId === d.id) link(c)
  } else if (item.kind === "multa") {
    const m = item.raw as Multa
    const due = m.expiresAt ? new Date(m.expiresAt) : null
    people = [
      { role: t("parties.sanctioned"), ref: m.player, standing: true },
      { role: t("parties.issuer"), ref: m.issuedBy },
    ]
    facts = [
      { label: t("facts.amount"), value: money(m.amount) },
      m.paidAt ? { label: t("facts.paid"), value: day(m.paidAt) } : { label: t(item.status === "late" ? "facts.wasDue" : "facts.due"), value: due ? day(due) : t("noDue") },
      { label: t("facts.issued"), value: day(m.createdAt) },
      ...(m.article ? [{ label: t("facts.article"), value: <ArticleLink number={m.article} /> }] : []),
    ]
    body = m.reason
    add(m.createdAt, m.issuedBy.username, t("log.fined"))
    add(m.paidAt, m.player.username, t("log.paid"))
    for (const c of cases) if (c.kind === "apelacion" && (c.raw as Apelacion).multaId === m.id) link(c)
    if (m.denunciaId != null) link(cases.find((c) => c.kind === "denuncia" && c.id === m.denunciaId))
  } else if (item.kind === "apelacion") {
    const a = item.raw as Apelacion
    const m = multaOf(a.multaId) ?? a.multa ?? null
    people = [
      { role: t("parties.appellant"), ref: a.player, standing: true },
      { role: t("parties.issuer"), ref: m?.issuedBy ?? null },
    ]
    facts = [
      { label: t("facts.fine"), value: m ? `${m.code} · ${money(m.amount)}` : "—" },
      { label: t("facts.payment"), value: m ? (m.paidAt ? t("paidOn", { date: day(m.paidAt) }) : t("unpaid")) : "—" },
      { label: t("facts.filedOn"), value: day(a.createdAt) },
      ...(m ? [{ label: t("facts.ifVoided"), value: m.paidAt ? t("refundIfVoided", { amount: money(m.amount) }) : t("stopsIfVoided") }] : []),
    ]
    body = a.grounds
    decision = a.decision ?? null
    add(a.createdAt, a.player.username, t("log.appealFiled"))
    add(a.resolvedAt, a.reviewer?.username ?? sys, t(a.status === "overturned" ? "log.appealOverturned" : "log.appealUpheld"))
    link(cases.find((c) => c.kind === "multa" && c.id === a.multaId))
  } else if (item.kind === "subasta") {
    const s = item.raw as Subasta
    people = [{ role: t("parties.bidder"), ref: s.bidder, standing: true, empty: t("noBidder") }]
    facts = [
      { label: t("facts.startBid"), value: money(s.startBid) },
      { label: t("facts.bidCount"), value: s.bids > 0 ? String(s.bids) : t("none") },
      { label: t("facts.topBid"), value: s.bids > 0 ? money(s.currentBid) : "—" },
      { label: t("facts.closes"), value: stamp(s.endsAt) },
    ]
    body = s.reason ?? `${townName(s.town)} · ${t("plot", { number: s.number })}`
    for (const b of s.recentBids ?? []) bids.push({ id: String(b.id), when: stamp(b.createdAt), who: b.bidder.username ?? "—", amount: money(b.amount) })
    add(s.createdAt, sys, t("log.auctionOpened"))
  } else if (item.kind === "buscado") {
    const b = item.raw as Buscado
    people = [
      { role: t("parties.wanted"), ref: b.player, note: b.offense, standing: true },
      { role: t("parties.orderBy"), ref: b.reportedBy },
    ]
    facts = [
      { label: t("facts.severity"), value: t(`severity.${b.severity}`) },
      { label: t("facts.bounty"), value: money(b.bounty) },
      { label: t("facts.lastSeen"), value: b.lastSeen || "—" },
      { label: t("facts.notices"), value: String(b.noticeCount) },
    ]
    body = b.notes ? `${b.offense}\n\n${b.notes}` : b.offense
    add(b.createdAt, nameOf(b.reportedBy, t("reserved")), t("log.orderIssued", { amount: money(b.bounty) }))
    if (b.status === "captured") add(b.capturedAt, b.capturedBy ? nameOf(b.capturedBy, t("reserved")) : sys, t("log.captured"))
    if (b.status === "captured") outcome = outcomeText(tsb, b, money(b.bounty), t("reserved"))
    for (const c of cases) if (c.kind === "aviso" && (c.raw as Aviso).buscadoId === b.id) link(c)
  } else if (item.kind === "aviso") {
    const v = item.raw as Aviso
    const order = cases.find((c) => c.kind === "buscado" && c.id === v.buscadoId)
    const wanted = (order?.raw as Buscado | undefined) ?? null
    people = [
      { role: t("parties.informant"), ref: v.reporter },
      { role: t("parties.wanted"), ref: wanted?.player ?? null, standing: true, empty: "—" },
    ]
    facts = [
      { label: t("facts.order"), value: v.buscadoCode },
      { label: t("facts.seenAt"), value: v.place },
      { label: t("facts.received"), value: day(v.createdAt) },
    ]
    body = v.text
    decision = v.resolution ?? null
    add(v.createdAt, nameOf(v.reporter, t("reserved")), t("log.avisoSent"))
    if (v.status !== "pending") add(v.updatedAt, v.resolvedBy ? nameOf(v.resolvedBy, t("reserved")) : sys, t(v.status === "confirmed" ? "log.avisoConfirmed" : "log.avisoDiscarded"))
    link(order)
  } else if (item.kind === "expediente") {
    const e = item.raw as Expediente
    const debt = cases
      .filter((c) => c.kind === "multa" && (c.status === "pending" || c.status === "late") && (c.raw as Multa).player.uuid === e.subject.uuid)
      .reduce((sum, c) => sum + (c.raw as Multa).amount, 0)
    people = [
      { role: t("parties.subject"), ref: e.subject, standing: true },
      { role: t("parties.lead"), ref: e.lead },
    ]
    facts = [
      { label: t("facts.severity"), value: t(`severity.${e.severity}`) },
      { label: t("facts.opened"), value: day(e.openedAt ?? e.createdAt) },
      ...(e.closedAt ? [{ label: t("facts.closed"), value: day(e.closedAt) }] : []),
      { label: t("facts.debt"), value: money(debt) },
    ]
    body = e.title
    // The person's existing cases belong to the file: the server stores no links, so they are read from the loaded cases.
    for (const c of casesOfPerson(cases, e.subject.uuid, item.key)) link(c)
    add(e.openedAt ?? e.createdAt, e.lead.username, t("log.fileOpened"))
    for (const ev of file.data?.timeline ?? []) {
      add(ev.at, t.has(`eventKinds.${ev.kind}`) ? t(`eventKinds.${ev.kind}`) : ev.kind, ev.ref ? `${ev.text} (${ev.ref})` : ev.text)
      if (ev.kind === "cierre") decision = ev.text
      if (ev.ref) link(cases.find((c) => c.code === ev.ref))
    }
  }

  // Audit rows that name this code. Creation, resolution, payment and capture already read from the
  // record's own timestamps above, so only the rest (review, voiding, closing) comes from here.
  const COVERED = new Set(["create", "resolve", "pay", "capture", "note", "confirm", "discard"])
  // The accused never learns who reported: an audit row by the reporter (a withdrawal) reads «Reservado».
  const hiddenReporter = item.kind === "denuncia" && text.reporterHidden(item.raw as Denuncia) ? (item.raw as Denuncia).reporter?.uuid : undefined
  for (const a of audit.data?.items ?? []) {
    if (COVERED.has(a.action)) continue
    // «withdraw» is the reporter closing a report, or an Inspector closing a wanted order.
    const verb = verbOf(a.action, item.kind)
    const byReporter = (a.action === "withdraw" && item.kind === "denuncia") || (!!hiddenReporter && a.actor?.uuid === hiddenReporter)
    const who = hiddenReporter && byReporter ? t("reserved") : a.actor ? nameOf(a.actor, t("reserved")) : sys
    // The row's target is normally this very case: the header already says so, so it is not repeated.
    add(a.createdAt, who, a.target && a.target !== item.code ? `${verb} · ${a.target}` : verb)
  }

  // Notes: the citizen's added information and the officers' diligencias, in the same log. When the
  // viewer is the accused, the reporter's name stays reserved here too, as in the parties block.
  const hideCitizen = item.kind === "denuncia" && text.reporterHidden(item.raw as Denuncia)
  for (const n of notas.data ?? []) {
    add(n.createdAt, n.byCitizen && hideCitizen ? t("reserved") : nameOf(n.author, t("reserved")), n.text)
  }

  // Standing is for staff only and comes with the census record; two lookups at most per case.
  // A masked person («Reservado») is never looked up and never opens a record.
  const standingIds = people.map((p) => (p.standing && !isReserved(p.ref) ? (p.ref?.uuid ?? null) : null))
  const first = useCiudadano(standingIds[0] ?? null)
  const second = useCiudadano(standingIds[1] ?? null)
  const standingOf = (i: number) => {
    const s = (i === 0 ? first : second).data?.standing
    return s ? t(`standing.${s}`) : undefined
  }

  // A person opens as their civic card in the Registro (staff reach the dossier from there).
  const toFile = (uuid: string) => router.push(`${hrefOf("registro")}?id=${encodeURIComponent(uuid)}`)
  const parties: Party[] = people.map((p, i) => ({
    role: p.role,
    name: p.ref?.username ?? p.empty ?? "—",
    note: p.note ?? (p.standing ? standingOf(i) : undefined),
    known: Boolean(p.ref) && !isReserved(p.ref),
    onOpen: p.ref && !isReserved(p.ref) ? () => toFile((p.ref as PlayerRef).uuid) : undefined,
  }))

  const log: TimelineEntry[] = entries.sort((x, y) => x.at - y.at).map((e, i) => ({ id: String(i), when: e.when, who: e.who, text: e.text }))

  // The bar: the first two actions in the open, the rest behind «Más» when the window is short. A locked
  // action prints its reason once: in the bar for the two always visible, in the menu row for the rest
  // (the bar copy of those hides with their buttons).
  const reasons = actions.map((a) => lockText(a.lock))
  const whys: Array<{ text: string; short: boolean }> = []
  reasons.forEach((r, i) => {
    if (!r) return
    const known = whys.find((w) => w.text === r)
    if (known) known.short = known.short && i >= 2
    else whys.push({ text: r, short: i >= 2 })
  })
  const describedBy = (i: number) => (reasons[i] ? `gb-case-why-${whys.findIndex((w) => w.text === reasons[i])}` : undefined)
  const extra = actions.slice(2)

  return (
    <DetailPane
      bar={
        <>
          {actions.map((a, i) => (
            <Button
              key={a.key}
              tone={a.tone}
              className={i >= 2 ? "x2" : undefined}
              disabled={a.lock.off}
              loading={a.busy}
              aria-describedby={describedBy(i)}
              onClick={a.run}
            >
              {a.label}
            </Button>
          ))}
          {extra.length > 0 && (
            <span
              ref={moreRef}
              style={{ display: "contents" }}
              onBlur={(e) => {
                if (moreOpen && !e.currentTarget.contains(e.relatedTarget as Node | null)) setMoreOpen(false)
              }}
            >
              <Button className="more" aria-expanded={moreOpen} onClick={() => setMoreOpen((o) => !o)}>
                {t("more")}
              </Button>
              {moreOpen && (
                <div className="menu" role="group" aria-label={t("bar.label")}>
                  {extra.map((a, i) => {
                    const why = reasons[i + 2]
                    return (
                      <button
                        key={a.key}
                        type="button"
                        disabled={a.lock.off}
                        aria-describedby={why ? `gb-case-mwhy-${a.key}` : undefined}
                        onClick={() => {
                          setMoreOpen(false)
                          a.run()
                        }}
                      >
                        {a.label}
                        {why && <Why id={`gb-case-mwhy-${a.key}`}>{why}</Why>}
                      </button>
                    )
                  })}
                </div>
              )}
            </span>
          )}
          {whys.map((w, i) =>
            w.short ? (
              <span key={w.text} className="x2">
                <Why id={`gb-case-why-${i}`}>{w.text}</Why>
              </span>
            ) : (
              <Why key={w.text} id={`gb-case-why-${i}`}>
                {w.text}
              </Why>
            ),
          )}
          {note && <span className="mut">{note}</span>}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <Stamp tone={toneOf(statusKey)}>{ts(statusKey)}</Stamp>
      <div className="kick" style={{ color: DEP_INK[item.ink], fontWeight: 600 }}>
        {item.code} · {tk(item.kind)} · {td(item.dep)}
      </div>
      <h2 className="h2" style={{ margin: "8px 0 20px", maxWidth: 520 }}>
        {text.title(item)}
      </h2>
      <Parties items={parties} />
      <div className="mt-3.5 border-t-2 border-[var(--i)]">
        <Facts items={facts} />
      </div>
      <Section kicker={bodyLabel}>
        <p className="lead whitespace-pre-line" style={{ maxWidth: "64ch" }}>
          {body}
        </p>
      </Section>
      {decision && (
        <Section kicker={t("resolution")}>
          <p className="whitespace-pre-line" style={{ maxWidth: "64ch", fontSize: 15 }}>
            {decision}
          </p>
        </Section>
      )}
      {outcome && (
        <Section kicker={t("outcome")}>
          <p className="whitespace-pre-line" style={{ maxWidth: "64ch", fontSize: 15 }}>
            {outcome}
          </p>
        </Section>
      )}
      {bids.length > 0 && (
        <Section kicker={t("bids")}>
          {bids.map((b) => (
            <div key={b.id} className="log">
              <span className="wn">{b.when}</span>
              <span className="gb-b">{b.who}</span>
              <span className="num gb-b">{b.amount}</span>
            </div>
          ))}
        </Section>
      )}
      {links.length > 0 && (
        <Section kicker={t("linked")}>
          {links.map((l) => {
            const key = statusKeyOf(l)
            return (
              <button
                key={l.key}
                type="button"
                className="line"
                style={{ gridTemplateColumns: "72px minmax(0, 1fr) auto", width: "100%" }}
                onClick={() => onSelect(l.code)}
              >
                <span className="mono gb-b" style={{ fontSize: 13, color: DEP_INK[l.ink] }}>
                  {l.code}
                </span>
                <span className="plink ell">{text.title(l)}</span>
                <Tag tone={toneOf(key)}>{ts(key)}</Tag>
              </button>
            )
          })}
        </Section>
      )}
      <Section kicker={t("steps")}>
        {logFailed && (
          <div className="hstack" role="alert" style={{ gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
            <span style={{ color: "var(--bad)" }}>{t("logFailed")}</span>
            <Button size="sm" onClick={retryLog}>
              {tStates("retry")}
            </Button>
          </div>
        )}
        {logLoading && !logFailed && (
          <p className="mut" role="status">
            {t("logLoading")}
          </p>
        )}
        <Timeline entries={log} />
      </Section>
    </DetailPane>
  )
}
