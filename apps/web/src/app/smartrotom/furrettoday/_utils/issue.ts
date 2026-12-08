import type { FtArticle } from "./article";

/**
 * The cover rules, as pure functions over the one list the app already loads
 * (GET documents/news: published articles only). An "issue" is just the set of
 * articles that share an `issue` number; an article with no number is never on a
 * cover or in a contents page, it only appears in Secciones.
 *
 * Every function ignores drafts defensively: the reader endpoint never sends
 * them, but a draft must never reach a cover even if one slips through.
 */

const byNewest = (a: FtArticle, b: FtArticle) =>
  b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id;

const byOldest = (a: FtArticle, b: FtArticle) =>
  a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id;

/** The highest issue number among published articles; null when none carries one. */
export function currentIssueOf(articles: FtArticle[]): number | null {
  let max: number | null = null;
  for (const a of articles) {
    if (!a.published || a.issue == null) continue;
    if (max === null || a.issue > max) max = a.issue;
  }
  return max;
}

/** The published articles of issue `n`, newest first. */
export function articlesOfIssue(articles: FtArticle[], n: number): FtArticle[] {
  return articles
    .filter((a) => a.published && a.issue === n)
    .sort(byNewest);
}

/**
 * The cover story of an issue: the published, featured article (newest if
 * several), else the newest published one. A draft is never a lead.
 */
export function pickLead(issueArticles: FtArticle[]): FtArticle | null {
  const live = issueArticles.filter((a) => a.published).sort(byNewest);
  return live.find((a) => a.featured) ?? live[0] ?? null;
}

/**
 * The four cover side lines: articles with a figure + label first, then the
 * newest of the rest. Never contains the lead and never an empty slot — a
 * short issue just has fewer.
 */
export function sideLines(
  issueArticles: FtArticle[],
  lead: FtArticle | null,
  limit = 4,
): FtArticle[] {
  const others = issueArticles
    .filter((a) => a.published && a.id !== lead?.id)
    .sort(byNewest);
  const withFigure = others.filter((a) => a.coverFigure && a.coverLabel);
  const plain = others.filter((a) => !(a.coverFigure && a.coverLabel));
  return [...withFigure, ...plain].slice(0, limit);
}

/** «Y además»: issue articles that are neither the lead nor on a side line, newest first. */
export function yAdemas(
  issueArticles: FtArticle[],
  lead: FtArticle | null,
  sides: FtArticle[],
): FtArticle[] {
  const shown = new Set<number>([...sides.map((a) => a.id)]);
  if (lead) shown.add(lead.id);
  return issueArticles
    .filter((a) => a.published && !shown.has(a.id))
    .sort(byNewest);
}

export interface FtContentsEntry {
  article: FtArticle;
  /** 1-based page: the lead is always 1, the rest follow oldest first. */
  k: number;
}

/** «En este número»: the lead is page 1, then the others from oldest to newest. */
export function contentsOf(
  issueArticles: FtArticle[],
  lead: FtArticle | null,
): FtContentsEntry[] {
  const rest = issueArticles
    .filter((a) => a.published && a.id !== lead?.id)
    .sort(byOldest);
  const ordered = lead ? [lead, ...rest] : rest;
  return ordered.map((article, i) => ({ article, k: i + 1 }));
}

export interface FtTopEntry {
  article: FtArticle;
  claps: number;
  /** Bar width against the first row, 0..1. Zero when nobody has clapped yet. */
  ratio: number;
}

/** The five most-clapped published articles; ties go to the newest. */
export function top5(articles: FtArticle[], limit = 5): FtTopEntry[] {
  const ranked = articles
    .filter((a) => a.published)
    .sort((a, b) => b.claps - a.claps || byNewest(a, b))
    .slice(0, limit);
  const max = ranked[0]?.claps ?? 0;
  return ranked.map((article) => ({
    article,
    claps: article.claps,
    ratio: max > 0 ? article.claps / max : 0,
  }));
}

/** Cuts a headline to `words` words, with an ellipsis when it was longer. */
function cutWords(text: string, words: number): string {
  const parts = text.trim().split(/\s+/);
  return parts.length <= words ? text.trim() : `${parts.slice(0, words).join(" ")}…`;
}

/** How many server notices ride the ticker after the headlines (SC-72). */
export const MAX_TICKER_NOTICES = 2;

/**
 * The ticker: the current issue's articles, newest first, each as
 * "SECCIÓN · Title cut to 8 words" in capitals. At most 8 in all. While the
 * weekly poll is open, `voteItem` («¡Vota dentro! <pregunta>») leads it. Up to
 * two server `notices` (already worded, e.g. «TORNEOS · Copa Furret») follow
 * the headlines.
 */
export function tickerItems(
  articles: FtArticle[],
  sectionLabel: (article: FtArticle) => string,
  voteItem: string | null = null,
  limit = 8,
  notices: string[] = [],
): string[] {
  const n = currentIssueOf(articles);
  if (n === null) return [];
  const lead = voteItem ? [cutWords(voteItem, 12).toUpperCase()] : [];
  return [
    ...lead,
    ...articlesOfIssue(articles, n)
      .slice(0, limit - lead.length)
      .map((a) => `${sectionLabel(a)} · ${cutWords(a.title, 8)}`.toUpperCase()),
    ...notices.slice(0, MAX_TICKER_NOTICES).map((n) => n.toUpperCase()),
  ];
}

/** Whole-number percentage of each count over their sum; all zeros before the first vote. */
export function pollPercents(counts: number[]): number[] {
  const total = counts.reduce((sum, c) => sum + c, 0);
  return counts.map((c) => (total > 0 ? Math.round((c / total) * 100) : 0));
}

/** The three Test results, one per option position: a = first option, b = second, c = third. */
export const QUIZ_LETTERS = ["a", "b", "c"] as const;
export type QuizLetter = (typeof QUIZ_LETTERS)[number];

/**
 * The Test result: the letter picked most often. `answers` holds the chosen
 * option position (0, 1 or 2) per question; anything else (unanswered) is
 * ignored. A tie goes to the first letter in a/b/c order. null before any answer.
 */
export function quizResult(
  answers: ReadonlyArray<number | null | undefined>,
): QuizLetter | null {
  const counts = [0, 0, 0];
  for (const a of answers) {
    if (a === 0 || a === 1 || a === 2) counts[a] += 1;
  }
  const best = Math.max(...counts);
  if (best === 0) return null;
  return QUIZ_LETTERS[counts.indexOf(best)];
}

/** The «Cierra» presets staff pick from. */
export type ClosePreset = "thursday" | "friday" | "sunday";

const PRESET_WEEKDAY: Record<ClosePreset, number> = { thursday: 4, friday: 5, sunday: 0 };
const MADRID = "Europe/Madrid";

interface WallClock {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// A fixed tag on purpose: this only parses Latin digits and English weekday
// abbreviations out of the parts, it is never shown to anyone.
function madridClock(instant: Date): WallClock {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: MADRID,
    hourCycle: "h23",
    weekday: "short",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    year: Number(get("year")),
    month: Number(get("month")),
    day: Number(get("day")),
    hour: Number(get("hour")),
    minute: Number(get("minute")),
    second: Number(get("second")),
    weekday: WEEKDAYS.indexOf(get("weekday")),
  };
}

/** The instant at which Madrid's wall clock reads y-m-d 23:59:59 (DST-safe). */
function endOfMadridDay(year: number, month: number, day: number): Date {
  const wall = Date.UTC(year, month - 1, day, 23, 59, 59);
  let instant = wall;
  // Two passes settle the offset even when the day itself changes it.
  for (let i = 0; i < 2; i += 1) {
    const c = madridClock(new Date(instant));
    const shown = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second);
    instant += wall - shown;
  }
  return new Date(instant);
}

/**
 * «El jueves / viernes / domingo a medianoche»: the next such day at 23:59:59
 * Madrid time. Today counts while it has not ended, so choosing «el jueves» on
 * a Thursday afternoon closes tonight.
 */
export function closesAtFor(preset: ClosePreset, now: Date = new Date()): Date {
  const today = madridClock(now);
  const ahead = (PRESET_WEEKDAY[preset] - today.weekday + 7) % 7;
  // Date.UTC normalises day overflow, so month ends need no special case.
  const day = new Date(Date.UTC(today.year, today.month - 1, today.day + ahead));
  return endOfMadridDay(day.getUTCFullYear(), day.getUTCMonth() + 1, day.getUTCDate());
}
