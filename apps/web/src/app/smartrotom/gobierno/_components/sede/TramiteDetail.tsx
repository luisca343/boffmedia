"use client"

import { Fragment, useState, type ReactNode } from "react"
import { useFormatter, useTranslations } from "next-intl"
import { userMessageFrom } from "@/services/boffAPI"
import { useAddNota, useNotas, useWithdrawDenuncia } from "../../_hooks/queries"
import type { TramiteItem } from "../../_hooks/useTramites"
import { useGobMe } from "../../_hooks/useGobMe"
import { isAppealOpen } from "../../_utils/appeal"
import { townName } from "../../_utils/format"
import type { TramiteApelacion, TramiteAviso, TramiteDenuncia, TramiteMulta } from "../../_types"
import { BackButton, Button, Dialog, DetailPane, Facts, WrittenNoteDialog, Section, Stamp, Tag, Timeline, Why, type TimelineEntry } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"
import { AppealDialog } from "./AppealDialog"
import { ArticleLink } from "./ArticleLink"
import { PayFineDialog } from "./PayFineDialog"
import { apelacionOfMulta, canPay, dueAt, headline, isLate, lookOf, multaOfApelacion } from "./tramiteMeta"

type Entry = Omit<TimelineEntry, "id"> & { at: number }

/** The shortest information a citizen can add to their own report. Mirrors the server (NOTA_MIN_CITIZEN). */
const INFO_MIN = 10

/**
 * One of the citizen's own records, read from top to bottom: what happens now, the facts, what they
 * wrote, the decision, what it is linked to and the log built from the record's own timestamps.
 * A fine never shows who reported it (the data does not even carry it). Actions live in the bar:
 * Pagar and Apelar la multa, locked with a reason printed beside them.
 */
export function TramiteDetail({
  item,
  items,
  onSelect,
  onBack,
}: {
  item: TramiteItem
  items: readonly TramiteItem[]
  onSelect: (code: string) => void
  onBack: () => void
}) {
  const t = useTranslations("boletin.sede.tramites")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.status")
  const tc = useTranslations("boletin.sede.report.categories")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const addNota = useAddNota()
  const { me } = useGobMe()
  const notas = useNotas(item.kind, item.raw.id, item.kind !== "aviso")

  const look = lookOf(item)
  const money = (n: number) => `${format.number(n)} ₽`
  const day = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "long", year: "numeric" })
  const stamp = (iso: string | Date) => format.dateTime(new Date(iso), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  const you = t("who.you")
  const gov = t("who.gobierno")

  let title = ""
  let bodyLabel = ""
  let body = ""
  let next = ""
  let decision: string | null = null
  let facts: Array<{ label: string; value: ReactNode }> = []
  const entries: Entry[] = []
  const links: Array<{ code: string; title: string; ink: string; status: string; tone: ReturnType<typeof lookOf>["tone"]; open: () => void }> = []
  const actions: Array<{ key: string; node: (describedBy?: string) => ReactNode; lock: ReturnType<typeof citizenLock> }> = []

  if (item.kind === "multa") {
    const m: TramiteMulta = item.raw
    const late = isLate(m)
    const due = dueAt(m)
    const appeal = apelacionOfMulta(items, m)
    title = m.reason
    facts = [
      { label: t("amount"), value: money(m.amount) },
      m.paidAt ? { label: t("paid"), value: day(m.paidAt) } : { label: t("due"), value: due ? day(due) : t("noDue") },
      { label: t("issued"), value: day(m.createdAt) },
      ...(m.article ? [{ label: t("article"), value: <ArticleLink number={m.article} /> }] : []),
    ]
    // `withFineStatus` already marked an unpaid fine under appeal; a paid one keeps `paid` but still waits on its appeal.
    const underAppeal = m.status === "appealed" || (m.status === "paid" && isAppealOpen(appeal?.status))
    next =
      underAppeal
        ? t(m.paidAt ? "next.multaAppealedPaid" : "next.multaAppealed", { code: appeal?.code ?? "", amount: money(m.amount) })
        : m.status === "paid"
          ? t("next.multaPaid")
          : m.status === "cancelled"
            ? t("next.multaCancelled")
            : late
              ? t("next.multaLate")
              : due
                ? t("next.multaPending", { date: day(due) })
                : t("next.multaPendingNoDue")
    entries.push({ at: Date.parse(m.createdAt), when: stamp(m.createdAt), who: gov, text: t("log.multaIssued") })
    if (m.paidAt) entries.push({ at: Date.parse(m.paidAt), when: stamp(m.paidAt), who: you, text: t("log.multaPaid") })
    if (appeal) {
      entries.push({ at: Date.parse(appeal.createdAt), when: stamp(appeal.createdAt), who: you, text: t("log.appealFiled", { code: appeal.code }) })
      if (appeal.resolvedAt) entries.push({ at: Date.parse(appeal.resolvedAt), when: stamp(appeal.resolvedAt), who: gov, text: t("log.appealDecided", { status: ts(appeal.status) }) })
      const row = items.find((i) => i.kind === "apelacion" && i.raw.id === appeal.id)
      if (row) {
        const l = lookOf(row)
        links.push({ code: appeal.code, title: t("appealTitle", { code: m.code }), ink: l.ink, status: ts(l.statusKey), tone: l.tone, open: () => onSelect(appeal.code) })
      }
    }

    if (canPay(m)) {
      actions.push({
        key: "pay",
        lock: citizenLock(me, { offline: shell.offline, money: true }),
        node: (describedBy) => (
          <Button
            tone="civ"
            disabled={citizenLock(me, { offline: shell.offline, money: true }).off}
            aria-describedby={describedBy}
            onClick={() =>
              shell.openDialog((close) => (
                <PayFineDialog multa={m} onClose={close} onPaid={() => shell.flash(t("flash.paid", { code: m.code }))} />
              ))
            }
          >
            {t("actions.pay", { amount: money(m.amount) })}
          </Button>
        ),
      })
    }
    if (!appeal && !m.appealId && (m.status === "pending" || m.status === "paid")) {
      const lock = citizenLock(me, { offline: shell.offline, money: true, state: m.canAppeal ? null : (m.appealWhy ?? t("actions.appealClosed")) })
      actions.push({
        key: "appeal",
        lock,
        node: (describedBy) => (
          <Button
            disabled={lock.off}
            aria-describedby={describedBy}
            onClick={() =>
              shell.openDialog((close) => (
                <AppealDialog
                  multa={m}
                  onClose={close}
                  onDone={(code) => {
                    shell.flash(t("flash.appealed"))
                    onSelect(code)
                  }}
                />
              ))
            }
          >
            {t("actions.appeal")}
          </Button>
        ),
      })
    }
  } else if (item.kind === "denuncia") {
    const d: TramiteDenuncia = item.raw
    title = headline(d)
    bodyLabel = t("yourStory")
    body = d.description
    decision = d.resolution ?? null
    facts = [
      { label: t("category"), value: tc.has(d.category) ? tc(d.category) : d.category },
      { label: t("place"), value: d.town ? townName(d.town) : t("placeNone") },
      { label: t("filed"), value: day(d.createdAt) },
    ]
    next = t(`next.denuncia.${d.status}`)
    entries.push({ at: Date.parse(d.createdAt), when: stamp(d.createdAt), who: you, text: t("log.denunciaFiled") })
    // Only the reporter sees their own list, so every report here is theirs. Both actions end with the report: a closed one offers neither.
    const reportOpen = d.status === "pending" || d.status === "reviewing"
    if (reportOpen) {
      const lock = citizenLock(me, { offline: shell.offline, money: true })
      actions.push({
        key: "info",
        lock,
        node: (describedBy) => (
          <Button
            disabled={lock.off}
            aria-describedby={describedBy}
            onClick={() =>
              shell.openDialog((close) => (
                <WrittenNoteDialog
                  kicker={t("info.kicker", { code: d.code })}
                  title={t("info.title")}
                  intro={t("info.intro")}
                  label={t("info.label")}
                  placeholder={t("info.placeholder")}
                  okLabel={t("info.ok")}
                  min={INFO_MIN}
                  shortText={t("info.short", { min: INFO_MIN })}
                  failedText={(e) => userMessageFrom(e, t("info.failed"))}
                  onSubmit={async (text) => {
                    await addNota.mutateAsync({ kind: "denuncia", id: d.id, text })
                    shell.flash(t("flash.infoAdded"))
                  }}
                  onClose={close}
                />
              ))
            }
          >
            {t("actions.addInfo")}
          </Button>
        ),
      })
      actions.push({
        key: "withdraw",
        lock,
        node: (describedBy) => (
          <Button
            tone="dan"
            disabled={lock.off}
            aria-describedby={describedBy}
            onClick={() =>
              shell.openDialog((close) => (
                <WithdrawDialog code={d.code} id={d.id} onClose={close} onDone={() => shell.flash(t("flash.withdrawn", { code: d.code }))} />
              ))
            }
          >
            {t("actions.withdraw")}
          </Button>
        ),
      })
    }
    if (d.resolvedAt) entries.push({ at: Date.parse(d.resolvedAt), when: stamp(d.resolvedAt), who: gov, text: t("log.denunciaClosed", { status: ts(d.status) }) })
  } else if (item.kind === "aviso") {
    // The sender sees their own sighting; who confirmed or discarded it is the Gobierno. Nothing to act on.
    const v: TramiteAviso = item.raw
    title = t("avisoTitle", { order: v.buscadoCode })
    bodyLabel = t("yourSighting")
    body = v.text
    decision = v.resolution ?? null
    facts = [
      { label: t("order"), value: v.buscadoCode },
      { label: t("place"), value: v.place },
      { label: t("sentOn"), value: day(v.createdAt) },
    ]
    next = t(`next.aviso.${v.status}`)
    entries.push({ at: Date.parse(v.createdAt), when: stamp(v.createdAt), who: you, text: t("log.avisoSent") })
    if (v.resolvedAt) entries.push({ at: Date.parse(v.resolvedAt), when: stamp(v.resolvedAt), who: gov, text: t("log.avisoDecided", { status: ts(v.status) }) })
  } else {
    const a: TramiteApelacion = item.raw
    const m = multaOfApelacion(items, a)
    title = t("appealTitle", { code: a.multaCode })
    bodyLabel = t("yourGrounds")
    body = a.grounds
    decision = a.decision ?? null
    facts = [
      { label: t("fine"), value: m ? `${m.code} · ${money(m.amount)}` : a.multaCode },
      ...(m ? [{ label: t("payment"), value: m.paidAt ? t("paidOn", { date: day(m.paidAt) }) : t("unpaid") }] : []),
      { label: t("filedOn"), value: day(a.createdAt) },
    ]
    next =
      a.status === "overturned"
        ? t(m?.paidAt ? "next.appealOverturnedPaid" : "next.appealOverturned")
        : a.status === "upheld"
          ? t("next.appealUpheld")
          : t("next.appealPending")
    entries.push({ at: Date.parse(a.createdAt), when: stamp(a.createdAt), who: you, text: t("log.appealFiled", { code: a.code }) })
    if (a.resolvedAt) entries.push({ at: Date.parse(a.resolvedAt), when: stamp(a.resolvedAt), who: gov, text: t("log.appealDecided", { status: ts(a.status) }) })
    const row = m && items.find((i) => i.kind === "multa" && i.raw.id === m.id)
    if (m && row) {
      const l = lookOf(row)
      links.push({ code: m.code, title: m.reason, ink: l.ink, status: ts(l.statusKey), tone: l.tone, open: () => onSelect(m.code) })
    }
  }

  // Notes join the log in time order. A citizen's own are «Tú»; an officer's diligencia carries the officer's name.
  for (const n of notas.data ?? []) {
    entries.push({ at: Date.parse(n.createdAt as string), when: stamp(n.createdAt), who: n.byCitizen ? you : n.author.username, text: <span className="whitespace-pre-line">{n.text}</span> })
  }

  const log: TimelineEntry[] = entries.sort((x, y) => x.at - y.at).map((e, i) => ({ id: String(i), when: e.when, who: e.who, text: e.text }))
  const whyId = "gb-tramite-why"
  const reason = actions.map((a) => lockText(a.lock)).find(Boolean) ?? null

  return (
    <DetailPane
      bar={
        <>
          {actions.map((a) => (
            <Fragment key={a.key}>{a.node(reason ? whyId : undefined)}</Fragment>
          ))}
          {reason && <Why id={whyId}>{reason}</Why>}
          {actions.length === 0 && <span className="mut">{t("nothingToDo")}</span>}
        </>
      }
    >
      <BackButton onClick={onBack} label={t("back")} />
      <Stamp tone={look.tone}>{ts(look.statusKey)}</Stamp>
      <div className="kick" style={{ color: look.ink, fontWeight: 600 }}>
        {item.code} · {tk(item.kind)}
      </div>
      <h2 className="h2" style={{ margin: "8px 0 0", maxWidth: 520 }}>
        {title}
      </h2>
      <div className="mt-3.5 max-w-[68ch] border border-[var(--i)] bg-[var(--g)] px-3.5 py-3">
        <div className="kick mb-1">{t("whatNow")}</div>
        <p>{next}</p>
      </div>
      <div className="mt-3.5 border-t-2 border-[var(--i)]">
        {item.kind === "multa" && <div className="kick pt-3">{t("facts")}</div>}
        <Facts items={facts} />
      </div>
      {body && (
        <Section kicker={bodyLabel}>
          <p className="lead whitespace-pre-line" style={{ maxWidth: "64ch" }}>
            {body}
          </p>
        </Section>
      )}
      {decision && (
        <Section kicker={t("resolution")}>
          <p className="whitespace-pre-line" style={{ maxWidth: "64ch", fontSize: 15 }}>
            {decision}
          </p>
        </Section>
      )}
      {links.length > 0 && (
        <Section kicker={t("related")}>
          {links.map((l) => (
            <button
              key={l.code}
              type="button"
              className="line"
              style={{ gridTemplateColumns: "72px minmax(0, 1fr) auto", width: "100%" }}
              onClick={l.open}
            >
              <span className="mono gb-b" style={{ fontSize: 13, color: l.ink }}>
                {l.code}
              </span>
              <span className="plink ell">{l.title}</span>
              <Tag tone={l.tone}>{l.status}</Tag>
            </button>
          ))}
        </Section>
      )}
      <Section kicker={t("log.title")}>
        <Timeline entries={log} />
      </Section>
    </DetailPane>
  )
}

/** Confirm withdrawing one's own report. It closes the report for good (no undo), so the dialog says so. */
function WithdrawDialog({ code, id, onClose, onDone }: { code: string; id: number; onClose: () => void; onDone: () => void }) {
  const t = useTranslations("boletin.sede.tramites.withdraw")
  const withdraw = useWithdrawDenuncia()
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    try {
      await withdraw.mutateAsync(id)
      onDone()
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker", { code })} title={t("title")} intro={t("intro")} okLabel={t("ok")} okTone="dan" busy={withdraw.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <p className="mut">{t("body")}</p>
    </Dialog>
  )
}
