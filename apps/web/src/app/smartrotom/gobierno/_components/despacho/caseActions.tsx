"use client"

import { useEffect, useRef, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "next-intl"
import { GobiernoService } from "@/services/api/smartrotom/gobiernoService"
import { userMessageFrom } from "@/services/boffAPI"
import {
  gobKeys,
  useAddExpedienteEvento,
  useAddNota,
  useAuditoria,
  useAvisos,
  useCancelMulta,
  useCaptureBuscado,
  useCloseExpediente,
  useCloseSubasta,
  useCreateBuscado,
  useCreateExpediente,
  useCreateMulta,
  useNormativa,
  useResolveApelacion,
  useResolveAviso,
  useResolveDenuncia,
  useRemindMulta,
  useReviewDenuncia,
  useTesoreria,
  useUpdateSubasta,
  useWithdrawBuscado,
} from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Apelacion, Aviso, Buscado, Case, Ciudadano, Denuncia, Multa, Paged, Subasta } from "../../_types"
import { PAY_DAYS, casesOfPerson } from "../../_utils/cases"
import { gate, type Lock } from "../../_utils/locks"
import { townName } from "../../_utils/format"
import { EXTEND_DAYS, MIN_CANCEL_REASON, auctionRef, endsAtMs, extendedEnd, outcomeOf } from "../../_utils/subastas"
import { AreaField, Dialog, InfoField, MoneyField, WrittenNoteDialog, PersonField, SegField, SelectField, TextField, type ButtonTone } from "../boletin"
import { useLockText, useShell } from "../shell/ShellContext"

/** The Normativa's fine cap and the shortest written reasons the server accepts. Mirrors GOB_RULES. */
const FINE_MAX = 5000
const MIN_FINE_REASON = 6
const MIN_WANTED_OFFENSE = 6
const MIN_VOID_REASON = 6
const MIN_NOTE = 6
const MIN_WITHDRAW_REASON = 6
const MIN_DISCARD_NOTE = 6
/** A reminder for one fine is allowed once an hour (the server refuses sooner). */
const REMIND_COOLDOWN_MS = 3_600_000
const MIN_DECISION = 10
const MIN_CONCLUSION = 10
const MIN_FILE_TITLE = 6

export type CaseAction = {
  key: string
  label: string
  tone?: ButtonTone
  lock: Lock
  busy?: boolean
  run: () => void
}

/** Whole, positive ₽ amount from what the officer typed; null when it is not one. */
function parseAmount(raw: string): number | null {
  const clean = raw.replace(/\s/g, "")
  if (!/^\d+$/.test(clean)) return null
  return Number(clean)
}

/**
 * The actions of one case for the signed-in officer, each already gated: no identity, offline
 * (money only), the rank table from `me`, then the record's own state. A locked action is returned
 * (not dropped) so the bar can print its reason beside it. What each kind offers is the whole of
 * SL1: denuncias are reviewed, resolved, archived, fined or escalated; fines are voided only while
 * unpaid (a paid fine is refunded only by an upheld appeal); appeals are decided; expedientes take
 * diligencias and close; sightings are confirmed or discarded; a wanted order is captured (the
 * officer picks who is paid) or withdrawn by an Inspector. A live auction is closed and charged
 * (the server settles it), extended by 1, 3 or 7 days, or cancelled with a reason.
 */
export function useCaseActions(c: Case, cases: readonly Case[]): { actions: CaseAction[]; note: string | null } {
  const t = useTranslations("boletin.despacho.caso")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const { me, uuid } = useGobMe()
  const review = useReviewDenuncia()
  const addNota = useAddNota()
  const remind = useRemindMulta()
  // The reminder cooldown is read from the case's own audit rows (same query CaseDetail reads), so the
  // button stays locked with its reason after a reload as well as right after sending.
  const audit = useAuditoria({ ref: c.code, pageSize: 50 })
  const closed = t("closedNote")

  // Every officer action files or moves something, so it is locked offline (RF-04) unless it only navigates.
  const lockFor = (key: string, opts: { money?: boolean; state?: string | null } = {}): Lock =>
    gate(me, key, { offline: shell.offline, money: opts.money ?? true, state: opts.state })
  const make = (key: string, label: string, lock: Lock, run: () => void, tone?: ButtonTone, busy?: boolean): CaseAction => ({
    key,
    label,
    lock,
    run: lock.off ? () => {} : run,
    tone,
    busy,
  })

  if (!c.open) return { actions: [], note: c.kind === "multa" && c.status === "paid" ? t("notes.multaPaid") : closed }

  const actions: CaseAction[] = []
  let note: string | null = null

  if (c.kind === "denuncia") {
    const d = c.raw as Denuncia
    const noAccused = d.accused ? null : t("locks.noAccused")
    actions.push(make("resolve", t("actions.resolve"), lockFor("resolver"), () => shell.openDialog((close) => <ResolveDenunciaDialog denuncia={d} dismiss={false} onClose={close} />), "pri"))
    if (d.status === "pending") {
      actions.push(
        make(
          "review",
          t("actions.review"),
          lockFor("revisar"),
          () => {
            void review
              .mutateAsync(d.id)
              .then(() => shell.flash(tf("reviewed", { code: d.code })))
              .catch((e) => shell.flash(userMessageFrom(e, tf("reviewFailed"))))
          },
          undefined,
          review.isPending,
        ),
      )
    }
    actions.push(make("fine", t("actions.fine"), lockFor("multar", { state: noAccused }), () => shell.openDialog((close) => <FineDialog denuncia={d} onClose={close} />)))
    actions.push(make("wanted", t("actions.wanted"), lockFor("buscar", { state: noAccused }), () => shell.openDialog((close) => <WantedDialog denuncia={d} onClose={close} />)))
    actions.push(make("archive", t("actions.archive"), lockFor("archivar"), () => shell.openDialog((close) => <ResolveDenunciaDialog denuncia={d} dismiss onClose={close} />), "qui"))
  } else if (c.kind === "multa") {
    const m = c.raw as Multa
    if (m.status === "pending") {
      const lastRemind = (audit.data?.items ?? [])
        .filter((a) => a.action === "remind")
        .reduce((latest, a) => Math.max(latest, Date.parse(a.createdAt as unknown as string) || 0), 0)
      const waitMin = Math.ceil((lastRemind + REMIND_COOLDOWN_MS - Date.now()) / 60_000)
      const cooling = lastRemind > 0 && waitMin > 0 ? t("locks.reminded", { minutes: waitMin }) : null
      actions.push(
        make(
          "remind",
          t("actions.remind"),
          lockFor("recordar", { state: cooling }),
          () => {
            void remind
              .mutateAsync(m.id)
              .then(() => shell.flash(tf("reminded", { code: m.code, name: m.player.username })))
              .catch((e) => shell.flash(userMessageFrom(e, tf("remindFailed"))))
          },
          undefined,
          remind.isPending,
        ),
      )
      actions.push(make("void", t("actions.voidFine"), lockFor("anularMulta"), () => shell.openDialog((close) => <VoidFineDialog multa={m} onClose={close} />), "dan"))
    } else {
      note = m.status === "appealed" ? t("notes.multaAppealed") : m.status === "paid" ? t("notes.multaPaid") : null
    }
  } else if (c.kind === "apelacion") {
    const a = c.raw as Apelacion
    const m = (cases.find((x) => x.kind === "multa" && x.id === a.multaId)?.raw as Multa | undefined) ?? a.multa ?? null
    const paid = Boolean(m?.paidAt)
    // Whoever issued the fine cannot review the appeal against it (the server refuses too).
    const state = !m ? t("locks.fineMissing") : uuid && m.issuedBy.uuid === uuid ? t("locks.issuer") : null
    if (m) {
      const label = paid ? t("actions.overturnRefund", { amount: `${format.number(m.amount)} ₽` }) : t("actions.overturn")
      actions.push(make("overturn", label, lockFor("apelacion", { state }), () => shell.openDialog((close) => <DecideAppealDialog apelacion={a} multa={m} overturn onClose={close} />), "pri"))
      actions.push(make("uphold", t("actions.uphold"), lockFor("apelacion", { state }), () => shell.openDialog((close) => <DecideAppealDialog apelacion={a} multa={m} overturn={false} onClose={close} />)))
    } else {
      actions.push(make("overturn", t("actions.overturn"), lockFor("apelacion", { state }), () => {}, "pri"))
      actions.push(make("uphold", t("actions.uphold"), lockFor("apelacion", { state }), () => {}))
    }
  } else if (c.kind === "subasta") {
    const a = c.raw as Subasta
    actions.push(make("closeAuction", t("actions.closeAuction"), lockFor("subasta"), () => shell.openDialog((close) => <CloseAuctionDialog subasta={a} onClose={close} />), "pri"))
    const ended = endsAtMs(a) <= Date.now() ? t("locks.auctionEnded") : null
    actions.push(make("extendAuction", t("actions.extendAuction"), lockFor("subasta", { state: ended }), () => shell.openDialog((close) => <ExtendAuctionDialog subasta={a} onClose={close} />)))
    actions.push(make("cancelAuction", t("actions.cancelAuction"), lockFor("subasta", { state: ended }), () => shell.openDialog((close) => <CancelAuctionDialog subasta={a} onClose={close} />), "dan"))
  } else if (c.kind === "buscado") {
    const b = c.raw as Buscado
    // The person an order names never acts on their own order, even when they are an officer (the server refuses too).
    const own = uuid && b.player.uuid === uuid ? t("locks.ownOrder") : null
    actions.push(make("capture", t("actions.capture"), lockFor("capturar", { state: own }), () => shell.openDialog((close) => <CaptureDialog buscado={b} onClose={close} />), "pri"))
    actions.push(make("withdrawOrder", t("actions.withdrawOrder"), lockFor("cerrarCaso", { state: own }), () => shell.openDialog((close) => <WithdrawOrderDialog buscado={b} onClose={close} />), "dan"))
  } else if (c.kind === "aviso") {
    const v = c.raw as Aviso
    const wanted = (cases.find((x) => x.kind === "buscado" && x.id === v.buscadoId)?.raw as Buscado | undefined) ?? null
    const own = uuid && wanted?.player.uuid === uuid ? t("locks.ownOrder") : null
    const orderClosed = wanted && wanted.status !== "active" ? t("locks.orderClosed") : null
    actions.push(make("confirmAviso", t("actions.confirmAviso"), lockFor("revisar", { state: own ?? orderClosed }), () => shell.openDialog((close) => <ResolveAvisoDialog aviso={v} confirm onClose={close} />), "pri"))
    actions.push(make("discardAviso", t("actions.discardAviso"), lockFor("revisar", { state: own }), () => shell.openDialog((close) => <ResolveAvisoDialog aviso={v} confirm={false} onClose={close} />), "qui"))
  } else if (c.kind === "expediente") {
    const e = c.raw as { id: number; code: string }
    actions.push(make("closeFile", t("actions.closeFile"), lockFor("cerrarCaso"), () => shell.openDialog((close) => <CloseFileDialog code={e.code} id={e.id} onClose={close} />), "pri"))
    actions.push(make("note", t("actions.addNote"), lockFor("nota"), () => shell.openDialog((close) => <NoteDialog code={e.code} id={e.id} onClose={close} />), "qui"))
  }

  // A diligencia can be added to any case but an expediente (its own diligencias are its events above)
  // and an aviso (it is decided with its own note).
  if (c.kind !== "expediente" && c.kind !== "aviso") {
    actions.push(
      make(
        "diligencia",
        t("actions.addNote"),
        lockFor("nota"),
        () =>
          shell.openDialog((close) => (
            <WrittenNoteDialog
              kicker={t("diligencia.kicker", { code: c.code })}
              title={t("diligencia.title")}
              intro={t("diligencia.intro")}
              label={t("diligencia.label")}
              okLabel={t("diligencia.ok")}
              min={MIN_NOTE}
              shortText={t("diligencia.short", { min: MIN_NOTE })}
              failedText={(e) => userMessageFrom(e, t("diligencia.failed"))}
              onSubmit={async (text) => {
                await addNota.mutateAsync({ kind: c.kind, id: c.id, text })
                shell.flash(tf("noteAdded", { code: c.code }))
              }}
              onClose={close}
            />
          )),
        "qui",
      ),
    )
  }

  if (actions.length === 0 && !note) note = t("notes.none")
  return { actions, note }
}

// ─── Dialogs ──────────────────────────────────────────────────────────────────

/** Resolve or archive a report with a written note (the citizen reads it in Mis trámites). */
function ResolveDenunciaDialog({ denuncia, dismiss, onClose }: { denuncia: Denuncia; dismiss: boolean; onClose: () => void }) {
  const tResolve = useTranslations("boletin.despacho.dialogs.resolve")
  const tDismiss = useTranslations("boletin.despacho.dialogs.dismiss")
  const pick = (key: "kicker" | "title" | "intro" | "label" | "placeholder" | "ok" | "failed") => {
    if (key === "kicker") return dismiss ? tDismiss("kicker", { code: denuncia.code }) : tResolve("kicker", { code: denuncia.code })
    if (key === "title") return dismiss ? tDismiss("title") : tResolve("title")
    if (key === "intro") return dismiss ? tDismiss("intro") : tResolve("intro")
    if (key === "label") return dismiss ? tDismiss("label") : tResolve("label")
    if (key === "placeholder") return dismiss ? tDismiss("placeholder") : tResolve("placeholder")
    if (key === "ok") return dismiss ? tDismiss("ok") : tResolve("ok")
    return dismiss ? tDismiss("failed") : tResolve("failed")
  }
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const shell = useShell()
  const resolve = useResolveDenuncia()
  const [note, setNote] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (note.trim().length < MIN_DECISION) {
      setFieldError(ts("short", { min: MIN_DECISION }))
      return
    }
    setFieldError(null)
    try {
      await resolve.mutateAsync({ id: denuncia.id, status: dismiss ? "dismissed" : "resolved", resolution: note.trim() })
      shell.flash(tf(dismiss ? "dismissed" : "resolved", { code: denuncia.code }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, pick("failed")))
    }
  }

  return (
    <Dialog
      kicker={pick("kicker")}
      title={pick("title")}
      intro={pick("intro")}
      okLabel={pick("ok")}
      busy={resolve.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <AreaField
        label={pick("label")}
        value={note}
        placeholder={pick("placeholder")}
        error={fieldError}
        onChange={(v) => {
          setNote(v)
          if (fieldError && v.trim().length >= MIN_DECISION) setFieldError(null)
        }}
      />
    </Dialog>
  )
}

/**
 * Fine the accused: amount within the Normativa cap and a written reason, then close the report
 * with «Multa M-NNNN emitida». Two server calls, so once the fine exists a retry only closes the
 * report: it can never issue a second fine.
 */
function FineDialog({ denuncia, onClose }: { denuncia: Denuncia; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.fine")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const createMulta = useCreateMulta()
  const resolve = useResolveDenuncia()
  const accused = denuncia.accused
  const issued = useRef<{ code: string; amount: number; reason: string } | null>(null)
  const [amount, setAmount] = useState("1000")
  const [reason, setReason] = useState("")
  const [article, setArticle] = useState("")
  const [errors, setErrors] = useState<{ amount?: string; reason?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const normativa = useNormativa()
  const money = (n: number) => `${format.number(n)} ₽`
  const articles = (normativa.data?.titles ?? []).flatMap((x) => x.articles)
  const cited = articles.find((a) => a.number === article)

  const submit = async () => {
    if (!accused) return
    setError(null)
    const value = parseAmount(amount)
    const next: { amount?: string; reason?: string } = {}
    if (!issued.current) {
      if (value == null || value < 1 || value > FINE_MAX) next.amount = t("amountInvalid", { max: FINE_MAX })
      if (reason.trim().length < MIN_FINE_REASON) next.reason = ts("short", { min: MIN_FINE_REASON })
    }
    setErrors(next)
    if (next.amount || next.reason) return

    if (!issued.current) {
      try {
        const created = await createMulta.mutateAsync({ playerUuid: accused.uuid, amount: value, reason: reason.trim(), denunciaId: denuncia.id, ...(article ? { article } : {}) })
        issued.current = { code: created.code, amount: value as number, reason: reason.trim() }
      } catch (e) {
        setError(userMessageFrom(e, t("failed")))
        return
      }
    }
    const fine = issued.current
    try {
      await resolve.mutateAsync({ id: denuncia.id, status: "resolved", resolution: t("resolution", { code: fine.code, reason: fine.reason }) })
      shell.flash(tf("fined", { fine: fine.code, name: accused.username, amount: money(fine.amount) }))
      onClose()
    } catch {
      setError(t("closeFailed", { code: fine.code }))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: denuncia.code })}
      title={t("title", { name: accused?.username ?? "—" })}
      intro={t("intro", { days: PAY_DAYS })}
      okLabel={t("ok")}
      okTone="dan"
      busy={createMulta.isPending || resolve.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <MoneyField
        label={t("amountLabel")}
        value={amount}
        onChange={setAmount}
        hint={t("amountHint", { max: money(FINE_MAX) })}
        error={errors.amount}
        disabled={issued.current != null}
      />
      <SelectField
        label={t("articleLabel")}
        value={article}
        onChange={setArticle}
        disabled={issued.current != null || articles.length === 0}
        hint={normativa.isError ? t("articleFailed") : cited?.sanction ? t("articleSanction", { sanction: cited.sanction }) : t("articleHint")}
        options={[{ value: "", label: t("articleNone") }, ...articles.map((a) => ({ value: a.number, label: t("articleOption", { number: a.number, name: a.name }) }))]}
      />
      <TextField
        label={t("reasonLabel")}
        value={reason}
        onChange={setReason}
        maxLength={255}
        error={errors.reason}
        disabled={issued.current != null}
      />
    </Dialog>
  )
}

const SEVERITIES = ["low", "medium", "high", "critical"] as const

/**
 * Publish a wanted order for the accused. The reward is checked against what the Treasury holds
 * (shown beside the field) but not moved: it leaves the Treasury only when a capture is confirmed.
 * Then the report closes as «Escalada a busca y captura (B-…)»; a retry after a failure on that
 * second call never publishes a second order.
 */
function WantedDialog({ denuncia, onClose }: { denuncia: Denuncia; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.wanted")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tc = useTranslations("boletin.despacho.caso")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const createBuscado = useCreateBuscado()
  const resolve = useResolveDenuncia()
  const treasury = useTesoreria()
  const accused = denuncia.accused
  const published = useRef<string | null>(null)
  const [severity, setSeverity] = useState<string>("medium")
  const [bounty, setBounty] = useState("2000")
  const [offense, setOffense] = useState("")
  const [seen, setSeen] = useState(denuncia.town ? denuncia.town.replace(/_/g, " ") : "")
  const [errors, setErrors] = useState<{ bounty?: string; offense?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const money = (n: number) => `${format.number(n)} ₽`
  const balance = treasury.data?.balance

  const submit = async () => {
    if (!accused) return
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
          playerUuid: accused.uuid,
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
    try {
      await resolve.mutateAsync({ id: denuncia.id, status: "resolved", resolution: t("resolution", { code }) })
      shell.flash(tf("wanted", { code, name: accused.username }))
      onClose()
    } catch {
      setError(t("closeFailed", { code }))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: denuncia.code })}
      title={t("title", { name: accused?.username ?? "—" })}
      intro={t("intro")}
      okLabel={t("ok")}
      okTone="dan"
      busy={createBuscado.isPending || resolve.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <SegField
        label={t("severityLabel")}
        value={severity}
        onChange={setSeverity}
        options={SEVERITIES.map((s) => ({ value: s, label: tc(`severity.${s}`) }))}
      />
      <MoneyField
        label={t("bountyLabel")}
        value={bounty}
        onChange={setBounty}
        hint={balance != null ? t("bountyHint", { balance: money(balance) }) : undefined}
        error={errors.bounty}
        disabled={published.current != null}
      />
      <TextField label={t("offenseLabel")} value={offense} onChange={setOffense} maxLength={255} error={errors.offense} disabled={published.current != null} />
      <TextField label={t("seenLabel")} value={seen} onChange={setSeen} maxLength={128} placeholder={t("seenPlaceholder")} disabled={published.current != null} />
    </Dialog>
  )
}

/**
 * Void an UNPAID fine with a written reason (owner decision Qd11: a paid fine is never voided
 * here, it is refunded only by an upheld appeal). No money moves; the dialog says so and shows the
 * amount that stops being demanded.
 */
function VoidFineDialog({ multa, onClose }: { multa: Multa; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.void")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const shell = useShell()
  const cancel = useCancelMulta()
  const [reason, setReason] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (reason.trim().length < MIN_VOID_REASON) {
      setFieldError(ts("short", { min: MIN_VOID_REASON }))
      return
    }
    setFieldError(null)
    try {
      await cancel.mutateAsync({ id: multa.id, reason: reason.trim() })
      shell.flash(tf("voided", { code: multa.code }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: multa.code })}
      title={t("title")}
      intro={t("intro", { name: multa.player.username })}
      okLabel={t("ok")}
      okTone="dan"
      busy={cancel.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("player")}>{multa.player.username}</InfoField>
      <InfoField label={t("amount")}>{`${format.number(multa.amount)} ₽`}</InfoField>
      <AreaField
        label={t("label")}
        value={reason}
        error={fieldError}
        onChange={(v) => {
          setReason(v)
          if (fieldError && v.trim().length >= MIN_VOID_REASON) setFieldError(null)
        }}
      />
    </Dialog>
  )
}

/**
 * Decide an appeal: void the fine (refunding it through the Treasury when it was paid) or uphold
 * it, with a written motivation the citizen reads. A refund shows the amount and what the Treasury
 * holds, cannot be sent offline, and the issuer of the fine never reaches this dialog.
 */
function DecideAppealDialog({ apelacion, multa, overturn, onClose }: { apelacion: Apelacion; multa: Multa; overturn: boolean; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.appeal")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me, uuid } = useGobMe()
  const tl = useTranslations("boletin.despacho.caso.locks")
  const decide = useResolveApelacion()
  const treasury = useTesoreria()
  const [motivation, setMotivation] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const money = (n: number) => `${format.number(n)} ₽`
  const refund = overturn && Boolean(multa.paidAt)
  const name = apelacion.player.username

  const lock = gate(me, "apelacion", {
    offline: shell.offline,
    money: true,
    state: uuid && multa.issuedBy.uuid === uuid ? tl("issuer") : null,
  })
  const note = lockText(lock)

  const submit = async () => {
    setError(null)
    if (motivation.trim().length < MIN_DECISION) {
      setFieldError(ts("short", { min: MIN_DECISION }))
      return
    }
    setFieldError(null)
    try {
      await decide.mutateAsync({ id: apelacion.id, outcome: overturn ? "overturned" : "upheld", decision: motivation.trim() })
      shell.flash(
        overturn
          ? refund
            ? tf("appealOverturnedRefund", { fine: multa.code, amount: money(multa.amount), name })
            : tf("appealOverturned", { fine: multa.code })
          : tf("appealUpheld", { fine: multa.code }),
      )
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: apelacion.code })}
      title={t(overturn ? "titleOverturn" : "titleUphold", { fine: multa.code })}
      intro={overturn ? (refund ? t("introOverturnPaid", { amount: money(multa.amount), name }) : t("introOverturn")) : t("introUphold")}
      okLabel={overturn ? (refund ? t("okOverturnRefund", { amount: money(multa.amount) }) : t("okOverturn")) : t("okUphold")}
      okTone={overturn ? "pri" : undefined}
      okDisabled={lock.off}
      okNote={note}
      busy={decide.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("fine")}>{multa.code}</InfoField>
      <InfoField label={t("amount")}>{money(multa.amount)}</InfoField>
      {refund && <InfoField label={t("refund")}>{money(multa.amount)}</InfoField>}
      {refund && treasury.data && <InfoField label={t("treasury")}>{money(treasury.data.balance)}</InfoField>}
      <AreaField
        label={t("label", { name })}
        value={motivation}
        error={fieldError}
        onChange={(v) => {
          setMotivation(v)
          if (fieldError && v.trim().length >= MIN_DECISION) setFieldError(null)
        }}
      />
    </Dialog>
  )
}

/** Confirm or discard a sighting. Confirming moves the order's last-seen place; discarding closes it with a note. */
function ResolveAvisoDialog({ aviso, confirm, onClose }: { aviso: Aviso; confirm: boolean; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.aviso")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const resolve = useResolveAviso()
  const [note, setNote] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const lock = gate(me, "revisar", { offline: shell.offline, money: true })
  const lockNote = lockText(lock)

  const submit = async () => {
    setError(null)
    if (!confirm && note.trim().length < MIN_DISCARD_NOTE) {
      setFieldError(ts("short", { min: MIN_DISCARD_NOTE }))
      return
    }
    setFieldError(null)
    try {
      await resolve.mutateAsync({ id: aviso.id, action: confirm ? "confirm" : "discard", ...(!confirm && { note: note.trim() }) })
      shell.flash(tf(confirm ? "avisoConfirmed" : "avisoDiscarded", { code: aviso.code }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: aviso.code })}
      title={t(confirm ? "titleConfirm" : "titleDiscard")}
      intro={confirm ? t("introConfirm", { place: aviso.place }) : t("introDiscard")}
      okLabel={t(confirm ? "okConfirm" : "okDiscard")}
      okTone={confirm ? "pri" : "dan"}
      okDisabled={lock.off}
      okNote={lockNote}
      busy={resolve.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("order")}>{aviso.buscadoCode}</InfoField>
      <InfoField label={t("place")}>{aviso.place}</InfoField>
      <InfoField label={t("text")}>{aviso.text}</InfoField>
      {!confirm && (
        <AreaField
          label={t("noteLabel")}
          value={note}
          error={fieldError}
          onChange={(v) => {
            setNote(v)
            if (fieldError && v.trim().length >= MIN_DISCARD_NOTE) setFieldError(null)
          }}
        />
      )}
    </Dialog>
  )
}

/**
 * Confirm a capture and choose who is paid the bounty: the citizen behind a confirmed aviso (the
 * default when there is one), the capturing officer, or nobody. It shows the bounty and what the
 * Treasury holds, and locks the button with its reason when the Treasury would fall short (or the
 * app is offline); the server checks the balance again before it moves anything.
 */
function CaptureDialog({ buscado, onClose }: { buscado: Buscado; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.capture")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me, username } = useGobMe()
  const capture = useCaptureBuscado()
  const avisos = useAvisos({ buscadoId: buscado.id, status: "confirmed", pageSize: 50 })
  const treasury = useTesoreria()
  const [choice, setChoice] = useState<"aviso" | "oficial" | "nadie" | null>(null)
  const [avisoId, setAvisoId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const money = (n: number) => `${format.number(n)} ₽`

  const confirmed = [...(avisos.data?.items ?? [])].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
  // The server's own default, mirrored: the earliest confirmed aviso's sender, else the officer.
  const payee = choice ?? (confirmed.length > 0 ? "aviso" : "oficial")
  const chosen = confirmed.find((v) => String(v.id) === avisoId) ?? confirmed[0] ?? null
  const balance = treasury.data?.balance
  const short = payee !== "nadie" && balance != null && buscado.bounty > balance
  const lock = gate(me, "capturar", { offline: shell.offline, money: true, state: short ? t("short", { balance: money(balance ?? 0) }) : null })
  const lockNote = lockText(lock)
  const options = [
    ...(confirmed.length > 0 ? [{ value: "aviso", label: t("payeeAviso") }] : []),
    { value: "oficial", label: t("payeeOficial") },
    { value: "nadie", label: t("payeeNadie") },
  ]

  const submit = async () => {
    setError(null)
    try {
      const done = await capture.mutateAsync({ id: buscado.id, payee, ...(payee === "aviso" && chosen && { avisoId: chosen.id }) })
      const paid = done.outcome?.paidFor ?? payee
      shell.flash(
        paid === "nadie"
          ? tf("capturedNobody", { code: buscado.code })
          : tf("capturedPaid", { code: buscado.code, amount: money(buscado.bounty), name: done.outcome?.payee?.username ?? username ?? "—" }),
      )
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: buscado.code })}
      title={t("title", { name: buscado.player.username })}
      intro={t("intro")}
      okLabel={payee === "nadie" ? t("okNobody") : t("ok", { amount: money(buscado.bounty) })}
      okTone="pri"
      okDisabled={lock.off}
      okNote={lockNote}
      busy={capture.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("bounty")}>{money(buscado.bounty)}</InfoField>
      <InfoField label={t("treasury")}>{balance != null ? money(balance) : "—"}</InfoField>
      <SegField label={t("payeeLabel")} value={payee} onChange={(v) => setChoice(v as "aviso" | "oficial" | "nadie")} options={options} hint={t(`hint.${payee}`)} />
      {payee === "aviso" &&
        (confirmed.length > 1 ? (
          <SelectField
            label={t("avisoLabel")}
            value={String(chosen?.id ?? "")}
            onChange={setAvisoId}
            options={confirmed.map((v) => ({ value: String(v.id), label: t("avisoOption", { code: v.code, name: v.reporter.username, place: v.place }) }))}
          />
        ) : chosen ? (
          <InfoField label={t("avisoLabel")}>{t("avisoOption", { code: chosen.code, name: chosen.reporter.username, place: chosen.place })}</InfoField>
        ) : null)}
      {payee === "oficial" && <InfoField label={t("officerLabel")}>{username ?? "—"}</InfoField>}
    </Dialog>
  )
}

/** Withdraw an order (Inspector or higher): a written reason, no bounty paid, no undo. */
function WithdrawOrderDialog({ buscado, onClose }: { buscado: Buscado; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.withdrawOrder")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const withdraw = useWithdrawBuscado()
  const lock = gate(me, "cerrarCaso", { offline: shell.offline, money: true })
  const lockNote = lockText(lock)
  const [reason, setReason] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (lock.off) return
    if (reason.trim().length < MIN_WITHDRAW_REASON) {
      setFieldError(ts("short", { min: MIN_WITHDRAW_REASON }))
      return
    }
    setFieldError(null)
    try {
      await withdraw.mutateAsync({ id: buscado.id, reason: reason.trim() })
      shell.flash(tf("orderWithdrawn", { code: buscado.code }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code: buscado.code })}
      title={t("title", { name: buscado.player.username })}
      intro={t("intro")}
      okLabel={t("ok")}
      okTone="dan"
      okDisabled={lock.off}
      okNote={lockNote}
      busy={withdraw.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <AreaField
        label={t("label")}
        value={reason}
        error={fieldError}
        onChange={(v) => {
          setReason(v)
          if (fieldError && v.trim().length >= MIN_WITHDRAW_REASON) setFieldError(null)
        }}
      />
    </Dialog>
  )
}

// ─── Auctions ─────────────────────────────────────────────────────────────────

/**
 * «Cerrar ahora y cobrar»: shows who leads and what will be charged before anything is. The charge
 * and the plot transfer are the server's: it pings the game first, so when the game does not answer
 * the server refuses with «El juego no responde» and the auction stays live; that sentence shows
 * in the dialog, which stays open. The dialog never computes an amount.
 */
function CloseAuctionDialog({ subasta, onClose }: { subasta: Subasta; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.auctionClose")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const close = useCloseSubasta()
  const lock = gate(me, "subasta", { offline: shell.offline, money: true })
  const [error, setError] = useState<string | null>(null)
  const money = (n: number) => `${format.number(n)} ₽`
  const sale = subasta.bidder != null
  const code = auctionRef(subasta.id)

  const submit = async () => {
    setError(null)
    if (lock.off) return
    try {
      const done = await close.mutateAsync(subasta.id)
      const outcome = outcomeOf(done)
      shell.flash(
        outcome === "sold" && done.bidder
          ? tf(done.handover === "pending" ? "auctionSoldPending" : "auctionSold", { code, name: done.bidder.username, amount: money(done.currentBid) })
          : outcome === "unsold"
            ? tf("auctionUnsold", { code })
            : outcome === "empty"
              ? tf("auctionEmpty", { code })
              : tf("auctionClosed", { code }),
      )
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code })}
      title={t("title")}
      intro={sale ? t("introSale") : t("introEmpty")}
      okLabel={sale ? t("ok", { amount: money(subasta.currentBid) }) : t("okEmpty")}
      okTone="dan"
      okDisabled={lock.off}
      okNote={lockText(lock)}
      busy={close.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("plot")}>{`${townName(subasta.town)} #${subasta.number}`}</InfoField>
      <InfoField label={t("leader")}>{subasta.bidder ? subasta.bidder.username : t("none")}</InfoField>
      <InfoField label={t("amount")}>{sale ? money(subasta.currentBid) : "—"}</InfoField>
    </Dialog>
  )
}

/** «Ampliar»: 1, 3 or 7 days from the later of the closing time and now (the server's rule); the leader is told. */
function ExtendAuctionDialog({ subasta, onClose }: { subasta: Subasta; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.auctionExtend")
  const tf = useTranslations("boletin.despacho.flash")
  const format = useFormatter()
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const update = useUpdateSubasta()
  const lock = gate(me, "subasta", { offline: shell.offline, money: true })
  const [days, setDays] = useState(String(EXTEND_DAYS[0]))
  const [error, setError] = useState<string | null>(null)
  const when = (ms: number) => format.dateTime(new Date(ms), { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })
  const code = auctionRef(subasta.id)

  const submit = async () => {
    setError(null)
    if (lock.off) return
    try {
      await update.mutateAsync({ id: subasta.id, extendDays: Number(days) })
      shell.flash(tf("auctionExtended", { code, days: Number(days) }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code })}
      title={t("title")}
      intro={t("intro")}
      okLabel={t("ok")}
      okDisabled={lock.off}
      okNote={lockText(lock)}
      busy={update.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("plot")}>{`${townName(subasta.town)} #${subasta.number}`}</InfoField>
      <InfoField label={t("current")}>{when(endsAtMs(subasta))}</InfoField>
      <SegField label={t("days")} value={days} onChange={setDays} options={EXTEND_DAYS.map((d) => ({ value: String(d), label: t("option", { days: d }) }))} />
      <InfoField label={t("next")}>{when(extendedEnd(endsAtMs(subasta), Date.now(), Number(days)))}</InfoField>
    </Dialog>
  )
}

/** «Cancelar»: voids the bids with a written reason the leader reads. Nobody is charged; the plot is vacant again. */
function CancelAuctionDialog({ subasta, onClose }: { subasta: Subasta; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.auctionCancel")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const update = useUpdateSubasta()
  const lock = gate(me, "subasta", { offline: shell.offline, money: true })
  const [reason, setReason] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const code = auctionRef(subasta.id)

  const submit = async () => {
    setError(null)
    if (lock.off) return
    if (reason.trim().length < MIN_CANCEL_REASON) {
      setFieldError(ts("short", { min: MIN_CANCEL_REASON }))
      return
    }
    setFieldError(null)
    try {
      await update.mutateAsync({ id: subasta.id, cancelReason: reason.trim() })
      shell.flash(tf("auctionCancelled", { code }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { code })}
      title={t("title")}
      intro={t("intro")}
      okLabel={t("ok")}
      okTone="dan"
      okDisabled={lock.off}
      okNote={lockText(lock)}
      busy={update.isPending}
      blockError={error}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <InfoField label={t("plot")}>{`${townName(subasta.town)} #${subasta.number}`}</InfoField>
      <InfoField label={t("leader")}>{subasta.bidder ? subasta.bidder.username : t("none")}</InfoField>
      <AreaField
        label={t("label")}
        value={reason}
        error={fieldError}
        onChange={(v) => {
          setReason(v)
          if (fieldError && v.trim().length >= MIN_CANCEL_REASON) setFieldError(null)
        }}
      />
    </Dialog>
  )
}

/** Add a diligencia to an open expediente (its own timeline events). */
function NoteDialog({ code, id, onClose }: { code: string; id: number; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.note")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const shell = useShell()
  const add = useAddExpedienteEvento()
  const [text, setText] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (text.trim().length < MIN_NOTE) {
      setFieldError(ts("short", { min: MIN_NOTE }))
      return
    }
    setFieldError(null)
    try {
      await add.mutateAsync({ id, kind: "nota", text: text.trim() })
      shell.flash(tf("noteAdded", { code }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker", { code })} title={t("title")} okLabel={t("ok")} busy={add.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <AreaField
        label={t("label")}
        value={text}
        error={fieldError}
        onChange={(v) => {
          setText(v)
          if (fieldError && v.trim().length >= MIN_NOTE) setFieldError(null)
        }}
      />
    </Dialog>
  )
}

/** Close an expediente with a written conclusion; its linked cases keep their state. */
function CloseFileDialog({ code, id, onClose }: { code: string; id: number; onClose: () => void }) {
  const t = useTranslations("boletin.despacho.dialogs.closeFile")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tf = useTranslations("boletin.despacho.flash")
  const shell = useShell()
  const close = useCloseExpediente()
  const [text, setText] = useState("")
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const submit = async () => {
    setError(null)
    if (text.trim().length < MIN_CONCLUSION) {
      setFieldError(ts("short", { min: MIN_CONCLUSION }))
      return
    }
    setFieldError(null)
    try {
      await close.mutateAsync({ id, conclusion: text.trim() })
      shell.flash(tf("fileClosed", { code }))
      onClose()
    } catch (e) {
      setError(userMessageFrom(e, t("failed")))
    }
  }

  return (
    <Dialog kicker={t("kicker", { code })} title={t("title")} intro={t("intro")} okLabel={t("ok")} busy={close.isPending} blockError={error} onOk={() => void submit()} onClose={onClose}>
      <AreaField
        label={t("label")}
        value={text}
        error={fieldError}
        onChange={(v) => {
          setText(v)
          if (fieldError && v.trim().length >= MIN_CONCLUSION) setFieldError(null)
        }}
      />
    </Dialog>
  )
}

/** Census search for the person under investigation: waits for two letters and a pause in typing. */
function useCensusSearch(text: string) {
  const [term, setTerm] = useState("")
  useEffect(() => {
    const id = setTimeout(() => setTerm(text.trim()), 250)
    return () => clearTimeout(id)
  }, [text])
  const q = { search: term, pageSize: 6 }
  return useQuery({
    queryKey: gobKeys.censo(q),
    enabled: term.length >= 2,
    queryFn: () => GobiernoService.censo(q) as Promise<Paged<Ciudadano>>,
  })
}

/** «Abrir expediente»: the person, the subject and the severity. The lead is the session's officer. */
export function OpenFileDialog({
  cases,
  onClose,
  onDone,
  onOpenCase,
}: {
  cases: readonly Case[]
  onClose: () => void
  onDone: (code: string, name: string) => void
  /** Go to one of the person's existing cases (the dialog closes first). */
  onOpenCase: (code: string) => void
}) {
  const t = useTranslations("boletin.despacho.dialogs.openFile")
  const tk = useTranslations("boletin.kinds")
  const ts = useTranslations("boletin.despacho.dialogs")
  const tc = useTranslations("boletin.despacho.caso")
  const create = useCreateExpediente()
  const [query, setQuery] = useState("")
  const [person, setPerson] = useState<{ uuid: string; name: string } | null>(null)
  const [title, setTitle] = useState("")
  const [severity, setSeverity] = useState<string>("medium")
  const [errors, setErrors] = useState<{ person?: string; title?: string }>({})
  const [error, setError] = useState<string | null>(null)
  const census = useCensusSearch(query)
  const results = census.data?.items ?? []
  const existing = casesOfPerson(cases, person?.uuid)

  const submit = async () => {
    setError(null)
    const next: { person?: string; title?: string } = {}
    if (!person) next.person = t("personRequired")
    if (title.trim().length < MIN_FILE_TITLE) next.title = ts("short", { min: MIN_FILE_TITLE })
    setErrors(next)
    if (!person || next.title) return
    try {
      const created = await create.mutateAsync({ title: title.trim(), subjectUuid: person.uuid, severity, dep: "justicia" })
      onDone(created.code, person.name)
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
      {person && (
        <div>
          <div className="kick">{t("existing")}</div>
          {existing.length === 0 ? (
            <p className="mut">{t("existingNone")}</p>
          ) : (
            <>
              <div style={{ maxHeight: 132, overflowY: "auto" }}>
                {existing.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    className="line"
                    style={{ gridTemplateColumns: "72px minmax(0, 1fr) auto", width: "100%" }}
                    onClick={() => {
                      onClose()
                      onOpenCase(c.code)
                    }}
                  >
                    <span className="mono gb-b" style={{ fontSize: 13 }}>
                      {c.code}
                    </span>
                    <span className="plink ell">{c.title}</span>
                    <span className="mut">{tk(c.kind)}</span>
                  </button>
                ))}
              </div>
              <p className="mut">{t("existingHint")}</p>
            </>
          )}
        </div>
      )}
      <TextField label={t("titleLabel")} value={title} onChange={setTitle} maxLength={255} placeholder={t("titlePlaceholder")} error={errors.title} />
      <SegField label={t("severityLabel")} value={severity} onChange={setSeverity} options={SEVERITIES.map((s) => ({ value: s, label: tc(`severity.${s}`) }))} />
    </Dialog>
  )
}
