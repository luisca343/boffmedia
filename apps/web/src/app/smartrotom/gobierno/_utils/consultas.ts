import type { Consulta } from "../_types"

// Limits the server enforces on a consulta (CreateConsultaDto); the form checks the same ones so a
// refusal never has to come back from the network for something the screen could have said.
export const CONSULTA_QUESTION = { min: 10, max: 200 } as const
export const CONSULTA_CONTEXT = { min: 20, max: 2000 } as const
export const CONSULTA_OPTION_MAX = 80
export const CONSULTA_OPTIONS = 3

export type ConsultaForm = { question: string; context: string; options: string[]; closes: string }

export type ConsultaErrors = {
  question?: "short" | "long"
  context?: "short" | "long"
  /** By option index. `duplicate` marks the later of two equal options (case-insensitive). */
  options: Array<"empty" | "long" | "duplicate" | undefined>
  closes?: "required" | "past"
}

/** Checks a new consulta the way the server will. `now` is injected so the close-time rule is testable. */
export function validateConsulta(form: ConsultaForm, now: number): ConsultaErrors {
  const errors: ConsultaErrors = { options: [] }
  const question = form.question.trim()
  if (question.length < CONSULTA_QUESTION.min) errors.question = "short"
  else if (question.length > CONSULTA_QUESTION.max) errors.question = "long"
  const context = form.context.trim()
  if (context.length < CONSULTA_CONTEXT.min) errors.context = "short"
  else if (context.length > CONSULTA_CONTEXT.max) errors.context = "long"

  const seen = new Set<string>()
  for (let i = 0; i < CONSULTA_OPTIONS; i++) {
    const label = (form.options[i] ?? "").trim()
    if (!label) errors.options[i] = "empty"
    else if (label.length > CONSULTA_OPTION_MAX) errors.options[i] = "long"
    else if (seen.has(label.toLowerCase())) errors.options[i] = "duplicate"
    seen.add(label.toLowerCase())
  }

  const at = form.closes ? new Date(form.closes).getTime() : Number.NaN
  if (Number.isNaN(at)) errors.closes = "required"
  else if (at <= now) errors.closes = "past"
  return errors
}

export const hasConsultaErrors = (e: ConsultaErrors): boolean => Boolean(e.question || e.context || e.closes || e.options.some(Boolean))

/** Open for voting: the server says open and its close time has not passed on this clock either. */
export const isConsultaOpen = (c: Pick<Consulta, "status" | "expiresAt">, now: number): boolean =>
  c.status === "open" && Date.parse(c.expiresAt) > now

/** Whole-number share of `votes` in `total`; 0 for an empty count. */
export const sharePercent = (votes: number, total: number): number => (total > 0 ? Math.round((votes / total) * 100) : 0)

/** Indexes of the options with the most votes, when the counts are visible and anyone voted. */
export function leadingOptions(c: Pick<Consulta, "options">): number[] {
  const counts = c.options.map((o) => o.votes)
  if (counts.some((v) => v == null)) return []
  const max = Math.max(...(counts as number[]))
  return max > 0 ? c.options.filter((o) => o.votes === max).map((o) => o.index) : []
}
