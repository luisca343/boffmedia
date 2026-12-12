/**
 * Body search helpers. Pure: no I/O, no DOM library.
 */
import { toPlainText } from './note-snippet';

const WINDOW = 140;
const LEAD = 50;

/** Escape `\`, `%` and `_` so user input is a literal inside LIKE. */
export function escapeLike(q: string): string {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export interface NoteSearchWindow {
  snippet: string;
  /** Offset of the match inside `snippet`; meaningless when matchLength is 0. */
  matchStart: number;
  /** 0 when the term is not in the body (title-only match): nothing to mark. */
  matchLength: number;
}

/**
 * Plain-text window (about 140 chars) around the first body hit of `q`.
 * With no body hit, the snippet is the start of the body and matchLength is 0.
 */
export function toSearchWindow(
  html: string | null | undefined,
  q: string,
): NoteSearchWindow {
  const text = toPlainText(html ?? '');
  const needle = q.replace(/\s+/g, ' ').trim().toLowerCase();
  const idx = needle ? text.toLowerCase().indexOf(needle) : -1;

  if (idx < 0) {
    const head =
      text.length > WINDOW ? `${text.slice(0, WINDOW).trimEnd()}…` : text;
    return { snippet: head, matchStart: 0, matchLength: 0 };
  }

  let start = Math.max(0, idx - LEAD);
  if (start > 0) {
    // Begin on a word boundary, never past the match.
    const space = text.indexOf(' ', start);
    if (space >= 0 && space < idx) start = space + 1;
  }
  const end = Math.min(
    text.length,
    Math.max(start + WINDOW, idx + needle.length),
  );
  const prefix = start > 0 ? '…' : '';
  const suffix = end < text.length ? '…' : '';
  return {
    snippet: `${prefix}${text.slice(start, end).trimEnd()}${suffix}`,
    matchStart: prefix.length + (idx - start),
    matchLength: needle.length,
  };
}
