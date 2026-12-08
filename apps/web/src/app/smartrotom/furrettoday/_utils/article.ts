import type { News, UpdateNewsDto } from "@boffmedia/shared";

import { intlLocale } from "@boffmedia/ui/locale";

import { accentFor, type FtAccent } from "./accents";

/**
 * The magazine's view of a news row.
 *
 * The API stores a plain CMS article (title/subtitle/content/category). Every
 * editorial field the design asks for that is NOT a column — the eyebrow, the
 * read time, the dateline, the accent, the tags — is derived here, once, so no
 * component has to re-derive it and they cannot drift apart.
 *
 * `author` / `authorRole` / `issue` / `claps` ARE real columns (migration
 * 0025), but they are nullable on every pre-existing row, so treat them as
 * optional at every usage site.
 */
/**
 * The five fixed sections. The API stores the slug (enum since migration 0002);
 * the label is a translation key, `furrettoday.sectionNames.<id>`.
 */
export const SECTIONS = [
  { id: "servidor", labelKey: "sectionNames.servidor" },
  { id: "torneos", labelKey: "sectionNames.torneos" },
  { id: "comunidad", labelKey: "sectionNames.comunidad" },
  { id: "guias", labelKey: "sectionNames.guias" },
  { id: "opinion", labelKey: "sectionNames.opinion" },
] as const;

export type FtSection = (typeof SECTIONS)[number]["id"];

/**
 * The section of a stored category. A slug passes through; anything else (an old
 * Playwright mock, a row the migration has not reached) files under `servidor`.
 * This is a guard, not a mapping table: the real mapping lives in migration 0002.
 */
export function sectionOf(category: string | null | undefined): FtSection {
  const key = (category ?? "").trim().toLowerCase();
  return SECTIONS.find((s) => s.id === key)?.id ?? "servidor";
}

/**
 * A section slug as the generated DTO types it. The generator emits `category`
 * as a nominal enum, so the plain union does not assign to it even though the
 * wire value is the same string; this is the one place that bridges the two.
 */
export function sectionToDto(section: FtSection): UpdateNewsDto["category"] {
  return section as unknown as UpdateNewsDto["category"];
}

export interface FtArticle {
  id: number;
  title: string;
  /**
   * The RAW column — null when the newsroom never wrote one. The editor must bind
   * to this, never to `deck`: `deck` falls back to the body's opening sentence, so
   * saving it back would silently persist that fallback as a real subtitle.
   */
  subtitle: string | null;
  /** The standfirst for DISPLAY. Falls back to the opening sentence when unset. */
  deck: string;
  /** Uppercase kicker above the headline. */
  eyebrow: string;
  category: string | null;
  /** One of the five fixed sections. */
  section: FtSection;
  subcategory: string | null;
  accent: FtAccent;
  /** The big number on a cover side line, such as "32". */
  coverFigure: string | null;
  /** The words next to the figure, such as "Plazas en la Copa Brasa". */
  coverLabel: string | null;
  /** How many title words go in the big yellow line; null = automatic. */
  bigWords: number | null;
  /** Shows the ¡EXCLUSIVA! sticker when this article leads the cover. */
  exclusive: boolean;
  tags: string[];
  readTime: string;
  /** "17 · MAY · 2026" */
  dateline: string;
  /** "15 · MAY" — the compact form used on cards. */
  datelineShort: string;
  createdAt: Date;
  updatedAt: Date;
  imageUrl: string | null;
  buttonText: string | null;
  content: string;
  published: boolean;
  featured: boolean;
  author: string | null;
  authorRole: string | null;
  issue: number | null;
  claps: number;
  /** «Furret apunta»: the editor's aside, shown on the article only when filled. */
  aside: string | null;
  /** When the article's event happens; null = no event box. */
  eventAt: Date | null;
  /** A short line about the event («Entrada libre · Plaza Brasa»). */
  eventFacts: string | null;
}

const MONTHS = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
];

/** Average adult reading speed, in words per minute. */
const WPM = 200;

export function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/** "6 min" — derived from the body, because the API has no readtime column. */
export function readTimeOf(content: string): string {
  const words = stripHtml(content).split(/\s+/).filter(Boolean).length;
  return `${Math.max(1, Math.round(words / WPM))} min`;
}

function toDate(value: Date | string): Date {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? new Date(0) : d;
}

export function datelineOf(date: Date): string {
  return `${String(date.getDate()).padStart(2, "0")} · ${MONTHS[date.getMonth()]} · ${date.getFullYear()}`;
}

export function datelineShortOf(date: Date): string {
  return `${String(date.getDate()).padStart(2, "0")} · ${MONTHS[date.getMonth()]}`;
}

/** "17 de mayo, 2026" — the long form used in the article header. */
export function longDateOf(date: Date, locale?: string | null): string {
  return date.toLocaleDateString(intlLocale(locale), {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * The deck. Prefers the real `subtitle`; when an article has none, the opening
 * sentence of the body stands in rather than leaving a hole in the layout.
 */
function deckOf(news: News): string {
  const subtitle = news.subtitle?.trim();
  if (subtitle) return subtitle;

  const text = stripHtml(news.content ?? "");
  if (!text) return "";
  const firstSentence = text.split(/(?<=[.!?])\s/)[0] ?? text;
  return firstSentence.length > 180
    ? `${firstSentence.slice(0, 177).trimEnd()}…`
    : firstSentence;
}

export function toArticle(news: News): FtArticle {
  const createdAt = toDate(news.createdAt);
  const category = news.category?.trim() || null;
  const section = sectionOf(category);
  const subcategory = news.subcategory?.trim() || null;

  return {
    id: news.id,
    title: news.title,
    subtitle: news.subtitle?.trim() || null,
    deck: deckOf(news),
    eyebrow: (subcategory || section).toUpperCase(),
    category,
    section,
    subcategory,
    accent: accentFor(section),
    coverFigure: news.coverFigure?.trim() || null,
    coverLabel: news.coverLabel?.trim() || null,
    bigWords: news.bigWords ?? null,
    exclusive: Boolean(news.exclusive),
    tags: [section, subcategory].filter((t): t is string => Boolean(t)),
    readTime: readTimeOf(news.content ?? ""),
    dateline: datelineOf(createdAt),
    datelineShort: datelineShortOf(createdAt),
    createdAt,
    updatedAt: toDate(news.updatedAt),
    imageUrl: news.imageUrl?.trim() || null,
    buttonText: news.buttonText?.trim() || null,
    content: news.content ?? "",
    published: Boolean(news.published),
    featured: Boolean(news.featured),
    author: news.author?.trim() || null,
    authorRole: news.authorRole?.trim() || null,
    issue: news.issue ?? null,
    claps: news.claps ?? 0,
    aside: news.aside?.trim() || null,
    eventAt: eventDateOf(news.eventAt),
    eventFacts: news.eventFacts?.trim() || null,
  };
}

/** The stored ISO instant as a Date; null for empty or unparseable values. */
function eventDateOf(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * The event countdown. `future` while the event is still ahead (days/hours/minutes
 * are the whole units remaining, so under a minute reads 0/0/0); `past` once the
 * moment is reached (exactly now counts as started), with no units to run.
 */
export function countdownTo(
  eventAt: Date | number,
  now: Date | number,
):
  | { state: "future"; days: number; hours: number; minutes: number }
  | { state: "past"; days: 0; hours: 0; minutes: 0 } {
  const diff = Number(eventAt) - Number(now);
  if (!(diff > 0)) return { state: "past", days: 0, hours: 0, minutes: 0 };
  const totalMinutes = Math.floor(diff / 60_000);
  return {
    state: "future",
    days: Math.floor(totalMinutes / 1440),
    hours: Math.floor((totalMinutes % 1440) / 60),
    minutes: totalMinutes % 60,
  };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * An ISO instant as the value of a `datetime-local` input: the viewer's LOCAL
 * wall-clock time, "YYYY-MM-DDTHH:mm" (no zone, which is what the input wants).
 */
export function isoToLocalInput(date: Date | null): string {
  if (!date) return "";
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}T${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/**
 * The reverse: a `datetime-local` value read as LOCAL time and sent as the UTC
 * ISO instant the API stores. Null for empty or invalid input.
 */
export function localInputToIso(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * The headline split of a cover lead: `big` is the yellow line, `rest` the black
 * strip under it. With `bigWords` the first N words go big; otherwise the split
 * is at the first comma or colon within 40 characters (the mark stays in the big
 * line), else after four words.
 */
export function splitTitle(
  title: string,
  bigWords?: number | null,
): { big: string; rest: string } {
  const clean = title.trim().replace(/\s+/g, " ");
  const words = clean.split(" ").filter(Boolean);
  if (words.length === 0) return { big: "", rest: "" };

  let count: number;
  if (bigWords && bigWords > 0) {
    count = Math.min(bigWords, words.length);
  } else {
    const mark = clean.slice(0, 40).search(/[,:]/);
    if (mark > 0) {
      const big = clean.slice(0, mark + 1).trim();
      return { big, rest: clean.slice(mark + 1).trim() };
    }
    count = Math.min(4, words.length);
  }
  return {
    big: words.slice(0, count).join(" "),
    rest: words.slice(count).join(" "),
  };
}

/**
 * The folio of the k-th piece (1-based) of issue n: the page number zero-padded
 * to two digits, put into the translated template (`folio` in the catalog,
 * "Nº {issue} · pág. {page}"), so no wording lives here.
 */
export function folioOf(
  issue: number,
  k: number,
  format: (parts: { issue: number; page: string }) => string,
): string {
  return format({ issue, page: String(k).padStart(2, "0") });
}

/**
 * The body of an article, split for the reading layout: the first blockquote
 * becomes the pull quote (its <cite>/<footer> the citation), the first <h2> the
 * intertitle, and `rest` is the remaining HTML untouched. Takes ALREADY
 * sanitized html and returns pieces of it, so nothing here needs re-sanitizing.
 */
export function quoteAndInterOf(html: string): {
  quote: { text: string; cite: string | null } | null;
  inter: string | null;
  rest: string;
} {
  let rest = html;
  let quote: { text: string; cite: string | null } | null = null;
  let inter: string | null = null;

  const bq = /<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/i.exec(rest);
  if (bq) {
    const inner = bq[1];
    const citeMatch = /<(cite|footer)\b[^>]*>([\s\S]*?)<\/\1>/i.exec(inner);
    const cite = citeMatch ? stripHtml(citeMatch[2]) || null : null;
    const text = stripHtml(
      citeMatch ? inner.replace(citeMatch[0], " ") : inner,
    );
    if (text) quote = { text, cite };
    rest = rest.replace(bq[0], "");
  }

  const h2 = /<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(rest);
  if (h2) {
    const text = stripHtml(h2[1]);
    if (text) inter = text;
    rest = rest.replace(h2[0], "");
  }

  return { quote, inter, rest: rest.trim() };
}

/** "Seguir leyendo": same section first, then whatever else is newest. */
export function relatedTo(
  article: FtArticle,
  pool: FtArticle[],
  limit = 3,
): FtArticle[] {
  const others = pool.filter((a) => a.id !== article.id && a.published);
  const sameSection = others.filter((a) => a.section === article.section);
  const rest = others.filter((a) => a.section !== article.section);
  return [...sameSection, ...rest].slice(0, limit);
}

/**
 * Free-text search across the fields a reader would actually search. Pass the
 * translated section label so «torneos» finds the section as well as its slug.
 */
export function matchesQuery(
  article: FtArticle,
  query: string,
  sectionLabel?: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    article.title.toLowerCase().includes(q) ||
    article.deck.toLowerCase().includes(q) ||
    article.section.includes(q) ||
    (sectionLabel ?? "").toLowerCase().includes(q) ||
    (article.author ?? "").toLowerCase().includes(q)
  );
}
