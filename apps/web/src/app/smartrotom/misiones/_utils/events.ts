/**
 * Event missions (SL8): a staff-authored window during which a set of quests is marked on the
 * boards. Everything here is pure so the boards, the admin page and the tests read the same rules:
 * which events are open at a given moment, which quest belongs to which event, how long is left,
 * and how a 400 from the API maps back onto a form field.
 */

/** The fields of an event the web reads. Dates arrive as ISO strings (the DTO types them as Date). */
export interface BoardEvent {
  id: number
  title: string
  description: string
  opensAt: string | Date
  closesAt: string | Date
  /** Closed early by staff. */
  closed: boolean
  questIds: number[]
}

export type EventState = "upcoming" | "open" | "ended" | "closed"

const ms = (date: string | Date) => (date instanceof Date ? date.getTime() : Date.parse(date))

/**
 * Open right now: not closed early and `opensAt <= now < closesAt`. The API only sends open events, but
 * the board checks again against the clock so a stale cache never keeps a closed event on the wall (B-87).
 */
export function isEventOpen(event: Pick<BoardEvent, "opensAt" | "closesAt" | "closed">, now: number): boolean {
  if (event.closed) return false
  const opens = ms(event.opensAt)
  const closes = ms(event.closesAt)
  if (Number.isNaN(opens) || Number.isNaN(closes)) return false
  return opens <= now && now < closes
}

/** The events that are open at `now`, in the order given. */
export function openEvents<T extends Pick<BoardEvent, "opensAt" | "closesAt" | "closed">>(events: readonly T[], now: number): T[] {
  return events.filter((event) => isEventOpen(event, now))
}

/** The admin ledger's four states. A closed-early event reads as closed even if its window has not ended. */
export function eventState(event: Pick<BoardEvent, "opensAt" | "closesAt" | "closed">, now: number): EventState {
  if (event.closed) return "closed"
  if (now >= ms(event.closesAt)) return "ended"
  if (now < ms(event.opensAt)) return "upcoming"
  return "open"
}

/**
 * The paper derive's merge: quest id -> the open event that marks it. The API refuses a quest that sits
 * in two overlapping events, so there is normally one; if two ever coexist, the one that closes first wins
 * because that is the deadline the player is racing.
 */
export function eventsByQuest<T extends Pick<BoardEvent, "questIds" | "closesAt">>(events: readonly T[]): Map<number, T> {
  const byQuest = new Map<number, T>()
  for (const event of events) {
    for (const id of event.questIds) {
      const current = byQuest.get(id)
      if (!current || ms(event.closesAt) < ms(current.closesAt)) byQuest.set(id, event)
    }
  }
  return byQuest
}

/** The unit symbols «Evento · 2 d 4 h» is written with; the caller passes the locale's. */
export interface TimeUnits {
  d: string
  h: string
  min: string
}

/**
 * Time left until `closesAt`, rounded up to the minute and written at two granularities at most:
 * «2 d 4 h», «5 h 12 min», «45 min». Never «0 min»: an open event with seconds left says «1 min».
 */
export function formatTimeLeft(closesAt: string | Date, now: number, units: TimeUnits): string {
  const left = Math.max(0, ms(closesAt) - now)
  const total = Math.max(1, Math.ceil(left / 60_000))
  const days = Math.floor(total / 1440)
  const hours = Math.floor((total % 1440) / 60)
  const minutes = total % 60
  if (days > 0) return `${days} ${units.d} ${hours} ${units.h}`
  if (hours > 0) return `${hours} ${units.h} ${minutes} ${units.min}`
  return `${minutes} ${units.min}`
}

const pad = (n: number) => String(n).padStart(2, "0")

/** An ISO instant as a `datetime-local` value in the viewer's own timezone («2026-12-10T10:00»). */
export function toLocalInput(iso: string | Date): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ""
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** A `datetime-local` value, read in the viewer's timezone, as the ISO instant the API takes. Empty or invalid gives "". */
export function fromLocalInput(value: string): string {
  if (!value) return ""
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "" : date.toISOString()
}

/** The form fields a server message can land on. */
export type EventField = "title" | "description" | "opensAt" | "closesAt" | "questIds"

/** What a 400's text says, in terms the form can show under the right field with its own copy. */
export interface EventFieldError {
  field: EventField | "form"
  /** `clash`: the quests already sit in another open event; `unknown`: the quest server does not know them. */
  kind: "invalid" | "order" | "clash" | "unknown"
  /** The quest ids a clash or unknown message names. */
  ids?: number[]
}

const FIELDS: readonly EventField[] = ["title", "description", "opensAt", "closesAt", "questIds"]

const idsOf = (text: string) => (text.match(/\d+/g) ?? []).map(Number)

/** Catalog codes the two service checks answer with (apps/api/src/common/errors/catalog.json). */
const CODE_CLASH = "MISIONES_EVENT_QUESTS_OVERLAP"
const CODE_UNKNOWN = "MISIONES_EVENT_QUESTS_UNKNOWN"

/**
 * Reads the API's 400/409 body. The two service checks are told apart by their error `code`; their machine
 * message carries nothing but the quest ids («questIds: quests 3, 5 …»), which is where `ids` comes from.
 * Validation (no code) joins every failure with «; » and each part starts with the field's name. The text
 * is machine copy and is never shown: the page writes its own sentence for each kind.
 */
export function parseEventErrors(message: string | undefined, code?: string): EventFieldError[] {
  if (code === CODE_CLASH) return [{ field: "questIds", kind: "clash", ids: idsOf(message ?? "") }]
  if (code === CODE_UNKNOWN) return [{ field: "questIds", kind: "unknown", ids: idsOf(message ?? "") }]
  if (!message) return []
  const found: EventFieldError[] = []
  for (const part of message.split(";").map((piece) => piece.trim()).filter(Boolean)) {
    const field = FIELDS.find((name) => part.startsWith(name))
    if (field === "closesAt" && /posterior/.test(part)) {
      found.push({ field, kind: "order" })
    } else if (field) {
      found.push({ field, kind: "invalid" })
    } else {
      found.push({ field: "form", kind: "invalid" })
    }
  }
  return found
}
