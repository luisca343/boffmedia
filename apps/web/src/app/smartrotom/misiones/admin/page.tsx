"use client"

import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "next-intl"
import type { MisionesEventEntity } from "@boffmedia/shared"
import { ApiError } from "@/services/http/core"
import { MisionesService } from "@/services/api/smartrotom/misionesService"
import { useBoffSession } from "@/services/useBoffSession"
import { BoardLoading, BoardMemo } from "../_components/BoardStatus"
import { BoardSign } from "../_components/BoardSign"
import { misionesKeys, useNow, useQuestCatalogue } from "../_hooks/queries"
import { eventState, fromLocalInput, parseEventErrors, toLocalInput, type EventField, type EventState } from "../_utils/events"

const ROOT = "/smartrotom/misiones"
const TITLE_MAX = 80
const DESCRIPTION_MAX = 500

/** What the form holds: `datetime-local` text in the viewer's timezone, converted to ISO on save. */
interface Draft {
  title: string
  description: string
  opensAt: string
  closesAt: string
  questIds: number[]
}

type FieldErrors = Partial<Record<EventField | "form", string[]>>

/** A new event opens at the next full hour and closes a week later: a window to edit, not a blank to fill. */
function newDraft(): Draft {
  const start = new Date()
  start.setHours(start.getHours() + 1, 0, 0, 0)
  const end = new Date(start.getTime() + 7 * 24 * 60 * 60 * 1000)
  return { title: "", description: "", opensAt: toLocalInput(start), closesAt: toLocalInput(end), questIds: [] }
}

const draftOf = (event: MisionesEventEntity): Draft => ({
  title: event.title,
  description: event.description ?? "",
  opensAt: toLocalInput(event.opensAt),
  closesAt: toLocalInput(event.closesAt),
  questIds: [...event.questIds],
})

type Mode = { kind: "closed" } | { kind: "new" } | { kind: "edit"; event: MisionesEventEntity }

/** A 401 or 403 from a staff route: the session is not staff (or has no linked player). */
const isDenied = (error: unknown) => error instanceof ApiError && (error.statusCode === 403 || error.statusCode === 401)

/** A field's label, set like the ledger's column heads: the board's small capitals over a ruled line. */
const HEAD_CLASS = "ms-lab border-b border-solid border-[rgba(47,79,127,.28)] pb-0.5 text-ms-ink-1"

const FIELD_CLASS =
  "[color-scheme:light] h-10 w-full min-w-0 rounded-[2px] border border-[#8A6A32] bg-[rgba(255,252,240,.78)] px-2.5 text-[16px] text-ms-ink-1 aria-[invalid=true]:border-[#A32B12] aria-[invalid=true]:border-2"

/** Anyone who is not WINGULL2_ADMIN reads this: no request is made, and the form is not on the page. */
function NotAllowed() {
  const t = useTranslations("misiones.eventsAdmin")
  return (
    <div className="flex min-h-full flex-col gap-5">
      <BoardSign title={t("title")} />
      <BoardMemo role="status" action={{ label: t("notAllowed.back"), href: ROOT }}>
        {t("notAllowed.body")}
      </BoardMemo>
    </div>
  )
}

/**
 * Eventos — the staff page (RF-38). A ledger: one line per event on the account-book paper the board already
 * uses for long lists, and the form for a new or edited event on a plain slip pinned above it. Reached from the
 * rail's «Eventos» sign (WINGULL2_ADMIN only); anyone else opening the URL gets the not-allowed memo.
 */
export default function EventsAdminPage() {
  const t = useTranslations("misiones.eventsAdmin")
  const { status, isRotomAdmin } = useBoffSession()
  if (status === "loading") return <BoardLoading>{t("loading")}</BoardLoading>
  if (!isRotomAdmin()) return <NotAllowed />
  return <Ledger />
}

function StateChip({ state }: { state: EventState }) {
  const t = useTranslations("misiones.eventsAdmin.state")
  // Four looks for four states: the event purple, a dashed outline (not yet), a plain outline (over), and red ink (cut short).
  const label = state === "open" ? t("open") : state === "upcoming" ? t("upcoming") : state === "ended" ? t("ended") : t("closed")
  const look =
    state === "open"
      ? "bg-[#4B2E78] text-[#F6EEFF]"
      : state === "upcoming"
        ? "border border-dashed border-current text-ms-ink-1"
        : state === "ended"
          ? "border border-solid border-[#54402A] text-[#54402A]"
          : "border border-solid border-[#A32B12] text-[#A32B12]"
  return <span className={`ms-lab inline-block whitespace-nowrap rounded-[2px] px-[7px] py-px ${look}`}>{label}</span>
}

function Ledger() {
  const t = useTranslations("misiones.eventsAdmin")
  const tStates = useTranslations("misiones.states")
  const format = useFormatter()
  const client = useQueryClient()
  const now = useNow()
  const list = useQuery({ queryKey: misionesKeys.events, retry: false, queryFn: () => MisionesService.listEvents() })

  const [mode, setMode] = useState<Mode>({ kind: "closed" })
  const [confirmId, setConfirmId] = useState<number | null>(null)
  const [closeError, setCloseError] = useState<number | null>(null)
  const [flash, setFlash] = useState("")
  const ledgerHeading = useRef<HTMLHeadingElement>(null)
  const newButton = useRef<HTMLButtonElement>(null)
  // Each row's «Cerrar antes de tiempo»: the confirm hands focus back to its own row.
  const closeTriggers = useRef(new Map<number, HTMLButtonElement | null>())

  const close = useMutation({
    mutationFn: (id: number) => MisionesService.closeEvent(id),
    onSuccess: (event) => {
      setConfirmId(null)
      setCloseError(null)
      setFlash(t("flash.closed", { title: event.title }))
      void client.invalidateQueries({ queryKey: ["misiones", "events"] })
      ledgerHeading.current?.focus()
    },
    onError: (_error, id) => setCloseError(id),
  })

  if (list.error && isDenied(list.error)) return <NotAllowed />

  const events = list.data ?? []
  const when = (date: string | Date) =>
    format.dateTime(new Date(date), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })

  const openForm = (next: Mode) => {
    setFlash("")
    setConfirmId(null)
    setMode(next)
  }

  return (
    <div className="flex min-h-full flex-col gap-5 [@media(max-height:560px)]:gap-3">
      <BoardSign title={t("title")} count={list.data ? events.length : undefined} />
      {flash && (
        <p role="status" className="ms-tira">
          {flash}
        </p>
      )}

      {mode.kind === "closed" ? (
        <button ref={newButton} type="button" className="ms-btn ms-btn-ink self-start" onClick={() => openForm({ kind: "new" })}>
          {t("new")}
        </button>
      ) : (
        <EventForm
          key={mode.kind === "edit" ? mode.event.id : "new"}
          editing={mode.kind === "edit" ? mode.event : null}
          onSaved={(event) => {
            setMode({ kind: "closed" })
            setFlash(t("flash.saved", { title: event.title }))
            requestAnimationFrame(() => ledgerHeading.current?.focus())
          }}
          onCancel={() => {
            setMode({ kind: "closed" })
            requestAnimationFrame(() => newButton.current?.focus())
          }}
        />
      )}

      {list.isLoading ? (
        <BoardLoading>{t("loading")}</BoardLoading>
      ) : list.error ? (
        <BoardMemo role="alert" action={{ label: tStates("retry"), onClick: () => void list.refetch() }}>
          {t("loadError")}
        </BoardMemo>
      ) : events.length === 0 ? (
        mode.kind === "closed" ? <BoardMemo role="status">{t("empty")}</BoardMemo> : null
      ) : (
        <section className="ms-pp ms-papel-libro ms-rA max-w-[56rem]" aria-labelledby="events-ledger">
          <span aria-hidden="true" className="ms-clavo ms-pin-rojo ms-pin-i" />
          <span aria-hidden="true" className="ms-clavo ms-pin-rojo ms-pin-d" />
          <div className="ms-pp-b">
            <h2 id="events-ledger" ref={ledgerHeading} tabIndex={-1} className="ms-lab pb-1">
              {t("ledger")}
            </h2>
            <p className="ms-eti max-w-[40rem] pb-2">{t("intro")}</p>
            <ul>
              {events.map((event) => {
                const state = eventState(event, now)
                const live = state === "open" || state === "upcoming"
                const confirming = confirmId === event.id
                return (
                  <li key={event.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-t border-solid border-[rgba(47,79,127,.28)] py-2.5">
                    <div className="min-w-0 flex-[1_1_14rem]">
                      <p className="text-[19px] font-semibold leading-tight text-ms-ink-1">{event.title}</p>
                      <p className="text-[15px] leading-tight text-ms-ink-3">
                        {t("row.dates", { opens: when(event.opensAt), closes: when(event.closesAt) })}
                      </p>
                      <p className="text-[15px] leading-tight text-ms-ink-3">{t("row.quests", { count: event.questIds.length })}</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <StateChip state={state} />
                      {live && (
                        <>
                          <button
                            type="button"
                            className="ms-btn ms-btn-line"
                            aria-label={t("actions.editAria", { title: event.title })}
                            onClick={() => openForm({ kind: "edit", event })}
                          >
                            {t("actions.edit")}
                          </button>
                          <button
                            type="button"
                            className="ms-btn ms-btn-line"
                            aria-label={t("actions.closeAria", { title: event.title })}
                            aria-expanded={confirming}
                            ref={(node) => {
                              closeTriggers.current.set(event.id, node)
                            }}
                            onClick={() => {
                              setFlash("")
                              setCloseError(null)
                              setConfirmId(confirming ? null : event.id)
                            }}
                          >
                            {t("actions.close")}
                          </button>
                        </>
                      )}
                    </div>
                    {confirming && (
                      <ConfirmClose
                        title={event.title}
                        pending={close.isPending}
                        failed={closeError === event.id}
                        onYes={() => close.mutate(event.id)}
                        onNo={() => {
                          setConfirmId(null)
                          requestAnimationFrame(() => closeTriggers.current.get(event.id)?.focus())
                        }}
                      />
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      )}
    </div>
  )
}

/** The inline «¿Cerrar ahora?» under a row. Focus lands on the safe answer; Esc keeps the event open and the parent refocuses the row's trigger. */
function ConfirmClose({
  title,
  pending,
  failed,
  onYes,
  onNo,
}: {
  title: string
  pending: boolean
  failed: boolean
  onYes: () => void
  onNo: () => void
}) {
  const t = useTranslations("misiones.eventsAdmin.confirm")
  const keep = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    keep.current?.focus()
  }, [])

  return (
    <div
      role="group"
      aria-label={t("title", { title })}
      className="flex basis-full flex-wrap items-center gap-x-3 gap-y-2 bg-[rgba(75,46,120,.1)] px-3 py-2"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation()
          onNo()
        }
      }}
    >
      <p className="min-w-0 flex-[1_1_16rem] text-[16px] leading-tight text-ms-ink-1">
        <strong>{t("title", { title })}</strong> {t("body")}
      </p>
      <div className="flex gap-2">
        <button ref={keep} type="button" className="ms-btn ms-btn-line" onClick={onNo}>
          {t("no")}
        </button>
        <button type="button" disabled={pending} className="ms-btn ms-btn-ink" onClick={onYes}>
          {pending ? t("closing") : t("yes")}
        </button>
      </div>
      {failed && (
        <p role="alert" className="basis-full text-[15px] font-semibold text-[#861F0E]">
          {t("error")}
        </p>
      )}
    </div>
  )
}

function Field({
  label,
  id,
  hint,
  errors,
  children,
}: {
  label: string
  id: string
  hint?: string
  errors?: string[]
  children: ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={HEAD_CLASS}>
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-[15px] leading-tight text-ms-ink-3">
          {hint}
        </p>
      )}
      {errors?.map((message) => (
        <p key={message} id={`${id}-error`} role="alert" className="text-[15px] font-semibold leading-tight text-[#861F0E]">
          {message}
        </p>
      ))}
    </div>
  )
}

/** The form for a new or edited event, on a plain slip. 400s land under the field they name. */
function EventForm({
  editing,
  onSaved,
  onCancel,
}: {
  editing: MisionesEventEntity | null
  onSaved: (event: MisionesEventEntity) => void
  onCancel: () => void
}) {
  const t = useTranslations("misiones.eventsAdmin")
  const tPaper = useTranslations("misiones.questPaper")
  const client = useQueryClient()
  const { quests, isLoading: questsLoading, isError: questsFailed } = useQuestCatalogue()
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const titleRef = useRef<HTMLInputElement>(null)

  const [draft, setDraft] = useState<Draft>(() => (editing ? draftOf(editing) : newDraft()))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [search, setSearch] = useState("")
  const [zone, setZone] = useState("")

  useEffect(() => {
    setZone(Intl.DateTimeFormat().resolvedOptions().timeZone)
    titleRef.current?.focus()
  }, [])

  // The first field with a message takes focus, so a keyboard user lands on what to fix.
  useEffect(() => {
    if (Object.keys(errors).length === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    // A short window shows the field but not always its message: bring the first message into view too.
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    formRef.current?.querySelector<HTMLElement>('[role="alert"]')?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" })
  }, [errors])

  const nameOf = (id: number) => quests.find((quest) => quest.id === id)?.name
  const quote = (ids: number[] | undefined) =>
    (ids ?? []).map((id) => {
      const name = nameOf(id)
      return name ? `«${name}»` : t("form.unknownQuest", { id })
    })

  // The picker lists the board's quests plus any picked id the board does not know, so editing never drops one silently.
  const options = useMemo(() => {
    const known = new Map(quests.map((quest) => [quest.id, quest.name]))
    for (const id of draft.questIds) if (!known.has(id)) known.set(id, t("form.unknownQuest", { id }))
    const needle = search.trim().toLowerCase()
    return [...known.entries()]
      .map(([id, name]) => ({ id, name }))
      .filter((option) => !needle || option.name.toLowerCase().includes(needle) || String(option.id) === needle)
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [quests, draft.questIds, search, t])

  const messagesFor = (error: unknown): FieldErrors => {
    const result: FieldErrors = {}
    const add = (field: EventField | "form", message: string) => {
      result[field] = [...(result[field] ?? []), message]
    }
    const parsed = error instanceof ApiError && (error.statusCode === 400 || error.statusCode === 409) ? parseEventErrors(error.message, error.code) : []
    if (parsed.length === 0) {
      add("form", isDenied(error) ? t("errors.denied") : t("errors.form"))
      return result
    }
    for (const item of parsed) {
      if (item.kind === "clash") {
        const names = quote(item.ids)
        add("questIds", t("errors.clash", { count: names.length, quests: names.join(", ") }))
      } else if (item.kind === "unknown") {
        const names = quote(item.ids)
        add("questIds", t("errors.unknown", { count: names.length, quests: names.join(", ") }))
      } else if (item.kind === "order") add("closesAt", t("errors.order"))
      else if (item.field === "title") add("title", t("errors.title", { max: TITLE_MAX }))
      else if (item.field === "description") add("description", t("errors.description", { max: DESCRIPTION_MAX }))
      else if (item.field === "opensAt" || item.field === "closesAt") add(item.field, t("errors.date"))
      else if (item.field === "questIds") add("questIds", t("errors.questsNone"))
      else add("form", t("errors.form"))
    }
    return result
  }

  const save = useMutation({
    mutationFn: (body: { title: string; description: string; opensAt: string; closesAt: string; questIds: number[] }) =>
      editing ? MisionesService.updateEvent(editing.id, body) : MisionesService.createEvent(body),
    onSuccess: (saved) => {
      // Both the staff list and the players' open read: a saved event can open the moment it is saved.
      void client.invalidateQueries({ queryKey: ["misiones", "events"] })
      onSaved(saved)
    },
    onError: (error) => setErrors(messagesFor(error)),
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const opensAt = fromLocalInput(draft.opensAt)
    const closesAt = fromLocalInput(draft.closesAt)
    const missing: FieldErrors = {}
    if (!draft.title.trim()) missing.title = [t("errors.required")]
    if (!opensAt) missing.opensAt = [t("errors.required")]
    if (!closesAt) missing.closesAt = [t("errors.required")]
    if (draft.questIds.length === 0) missing.questIds = [t("errors.questsNone")]
    if (Object.keys(missing).length > 0) {
      setErrors(missing)
      return
    }
    setErrors({})
    save.mutate({ title: draft.title.trim(), description: draft.description.trim(), opensAt, closesAt, questIds: draft.questIds })
  }

  const toggle = (id: number) =>
    setDraft((current) => ({
      ...current,
      questIds: current.questIds.includes(id) ? current.questIds.filter((other) => other !== id) : [...current.questIds, id],
    }))

  const bad = (field: EventField) => (errors[field] ? { "aria-invalid": true as const, "aria-describedby": `${formId}-${field}-error` } : {})

  return (
    <section className="ms-pp ms-papel-viejo w-full max-w-[44rem]" aria-labelledby={`${formId}-title`}>
      <span aria-hidden="true" className="ms-clavo ms-pin-oro ms-pin-c" />
      <form ref={formRef} onSubmit={submit} noValidate className="ms-pp-b gap-3.5 !px-5 !pb-5">
        <h2 id={`${formId}-title`} className="font-ms-sign text-[20px] font-semibold leading-tight text-ms-ink-1">
          {editing ? t("form.editTitle") : t("form.createTitle")}
        </h2>

        <Field label={t("form.name")} id={`${formId}-title-input`} hint={t("form.nameHint", { max: TITLE_MAX })} errors={errors.title}>
          <input
            ref={titleRef}
            id={`${formId}-title-input`}
            type="text"
            maxLength={TITLE_MAX}
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            className={FIELD_CLASS}
            {...(errors.title ? { "aria-invalid": true, "aria-describedby": `${formId}-title-input-error` } : {})}
          />
        </Field>

        <Field label={t("form.description")} id={`${formId}-description`} errors={errors.description}>
          <textarea
            id={`${formId}-description`}
            rows={2}
            maxLength={DESCRIPTION_MAX}
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            className={`${FIELD_CLASS} h-auto py-1.5 leading-snug`}
            {...bad("description")}
          />
        </Field>

        <div className="grid grid-cols-[repeat(auto-fit,minmax(13rem,1fr))] items-start gap-x-4 gap-y-3.5">
          <Field label={t("form.opens")} id={`${formId}-opensAt`} errors={errors.opensAt}>
            <input
              id={`${formId}-opensAt`}
              type="datetime-local"
              value={draft.opensAt}
              onChange={(event) => setDraft({ ...draft, opensAt: event.target.value })}
              className={FIELD_CLASS}
              {...bad("opensAt")}
            />
          </Field>
          <Field label={t("form.closes")} id={`${formId}-closesAt`} errors={errors.closesAt}>
            <input
              id={`${formId}-closesAt`}
              type="datetime-local"
              value={draft.closesAt}
              onChange={(event) => setDraft({ ...draft, closesAt: event.target.value })}
              className={FIELD_CLASS}
              {...bad("closesAt")}
            />
          </Field>
        </div>
        {zone && <p className="-mt-2 text-[15px] leading-tight text-ms-ink-3">{t("form.timezone", { zone })}</p>}

        <fieldset className="flex min-w-0 flex-col gap-1.5">
          <legend className={`${HEAD_CLASS} w-full`}>{t("form.quests")}</legend>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <input
              type="search"
              aria-label={t("form.search")}
              placeholder={t("form.search")}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={`${FIELD_CLASS} !h-9 max-w-[16rem] flex-1`}
              {...bad("questIds")}
            />
            <span role="status" className="ms-evt-time text-[15px] font-semibold text-ms-ink-2">
              {t("form.selected", { count: draft.questIds.length })}
            </span>
          </div>
          {errors.questIds?.map((message) => (
            <p key={message} id={`${formId}-questIds-error`} role="alert" className="text-[15px] font-semibold leading-tight text-[#861F0E]">
              {message}
            </p>
          ))}
          <ul className="ms-scroll max-h-44 overflow-auto border-b border-solid border-[rgba(47,79,127,.28)]">
            {questsLoading ? (
              <li className="px-3 py-2 text-[15px] text-ms-ink-3">{t("form.loadingQuests")}</li>
            ) : options.length === 0 ? (
              <li className="px-3 py-2 text-[15px] text-ms-ink-3">
                {questsFailed ? t("form.questsError") : quests.length === 0 ? t("form.noQuests") : t("form.noMatch")}
              </li>
            ) : (
              options.map((option) => (
                <li key={option.id} className="border-t border-solid border-[rgba(47,79,127,.28)]">
                  <label className="flex min-h-8 cursor-pointer items-center gap-2.5 px-2.5 text-[16px] text-ms-ink-1">
                    <input
                      type="checkbox"
                      checked={draft.questIds.includes(option.id)}
                      onChange={() => toggle(option.id)}
                      className="h-6 w-6 flex-none accent-[#4B2E78] [color-scheme:light]"
                    />
                    <span className="min-w-0 flex-1 truncate">{option.name}</span>
                    <span className="flex-none text-[15px] text-ms-ink-3">{tPaper("number", { n: option.id })}</span>
                  </label>
                </li>
              ))
            )}
          </ul>
        </fieldset>

        {errors.form?.map((message) => (
          <p key={message} role="alert" className="text-[15px] font-semibold leading-tight text-[#861F0E]">
            {message}
          </p>
        ))}

        <div className="flex flex-wrap gap-2 border-t border-solid border-[rgba(47,79,127,.28)] pt-3.5">
          <button type="submit" disabled={save.isPending} className="ms-btn ms-btn-ink">
            {save.isPending ? t("form.saving") : t("form.save")}
          </button>
          <button type="button" className="ms-btn ms-btn-line" onClick={onCancel}>
            {t("form.cancel")}
          </button>
        </div>
      </form>
    </section>
  )
}
