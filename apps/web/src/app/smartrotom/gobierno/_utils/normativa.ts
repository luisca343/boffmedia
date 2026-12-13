import type { Articulo, Titulo } from "../_types"
import { GOBIERNO_ROOT } from "./boletinNav"

// Limits the server enforces on an article (CreateArticuloDto / UpdateArticuloDto).
export const ARTICLE_NUMBER_RE = /^\d+(\.\d+)?$/
export const ARTICLE_NUMBER_MAX = 8
export const ARTICLE_NAME = { min: 4, max: 120 } as const
export const ARTICLE_TEXT = { min: 20, max: 1000 } as const
export const ARTICLE_SANCTION_MAX = 64
export const TITLE_NAME = { min: 4, max: 120 } as const

export type ArticleForm = {
  number: string
  name: string
  text: string
  sanction: string
  /** A title that does not exist yet needs its name. */
  titleName?: string
}

export type ArticleErrors = {
  number?: "format" | "long" | "taken"
  name?: "short" | "long"
  text?: "short" | "long"
  sanction?: "long"
  titleName?: "short" | "long"
}

/** Checks an article the way the server will. `taken` are the numbers already in the Normativa (empty when editing). */
export function validateArticle(form: ArticleForm, taken: ReadonlySet<string>, opts: { edit?: boolean; newTitle?: boolean } = {}): ArticleErrors {
  const errors: ArticleErrors = {}
  const number = form.number.trim()
  if (!opts.edit) {
    if (!ARTICLE_NUMBER_RE.test(number)) errors.number = "format"
    else if (number.length > ARTICLE_NUMBER_MAX) errors.number = "long"
    else if (taken.has(number)) errors.number = "taken"
  }
  const name = form.name.trim()
  if (name.length < ARTICLE_NAME.min) errors.name = "short"
  else if (name.length > ARTICLE_NAME.max) errors.name = "long"
  const text = form.text.trim()
  if (text.length < ARTICLE_TEXT.min) errors.text = "short"
  else if (text.length > ARTICLE_TEXT.max) errors.text = "long"
  if (form.sanction.trim().length > ARTICLE_SANCTION_MAX) errors.sanction = "long"
  if (opts.newTitle) {
    const t = (form.titleName ?? "").trim()
    if (t.length < TITLE_NAME.min) errors.titleName = "short"
    else if (t.length > TITLE_NAME.max) errors.titleName = "long"
  }
  return errors
}

export const hasArticleErrors = (e: ArticleErrors): boolean => Object.values(e).some(Boolean)

export const articleNumbers = (titles: readonly Titulo[]): Set<string> => new Set(titles.flatMap((t) => t.articles.map((a) => a.number)))

/** The title holding article `number`, if any. */
export const titleOfArticle = (titles: readonly Titulo[], number: string | null | undefined): Titulo | null =>
  (number ? titles.find((t) => t.articles.some((a) => a.number === number)) : null) ?? null

export type ArticleHit = { title: Titulo; article: Articulo }

const fold = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

/**
 * Articles whose number, name, text or sanction contain every word of `query` (accents and case
 * ignored), across all titles, in Normativa order. An empty query matches nothing: the caller
 * shows the title index instead.
 */
export function searchArticles(titles: readonly Titulo[], query: string): ArticleHit[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  const hits: ArticleHit[] = []
  for (const title of titles) {
    for (const article of title.articles) {
      const hay = fold(`art ${article.number} ${article.name} ${article.text} ${article.sanction ?? ""}`)
      if (words.every((w) => hay.includes(w))) hits.push({ title, article })
    }
  }
  return hits
}

/** Where a cited article is read in the Sede. */
export const articleHref = (number: string): string => `${GOBIERNO_ROOT}/normativa?a=${encodeURIComponent(number)}`
