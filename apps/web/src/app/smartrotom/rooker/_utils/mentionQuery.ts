/**
 * The «@handle» being typed at the caret, if any.
 *
 * A mention starts with «@» at a word start (the start of the text or after anything that
 * is not a letter, digit, «_» or «@»), so an email («a@b.com») and «@@x» never open the
 * list. Handles are lowercase letters, digits and «_» (HANDLE_REGEX on the server), and
 * the typing is matched case-insensitively. `start` is the index of the «@», `end` the
 * caret: replacing `text.slice(start, end)` swaps the half-typed handle for the picked one.
 */
export interface MentionToken {
  start: number
  end: number
  /** The letters after the «@» (as typed, may be empty). */
  query: string
}

const WORD = /[\p{L}\p{N}_]/u

export function mentionQuery(text: string, caret: number): MentionToken | null {
  if (caret < 1 || caret > text.length) return null
  let i = caret
  while (i > 0 && /[A-Za-z0-9_]/.test(text[i - 1])) i--
  if (i === 0 || text[i - 1] !== "@") return null
  const at = i - 1
  const before = at > 0 ? text[at - 1] : ""
  if (before && (WORD.test(before) || before === "@")) return null
  return { start: at, end: caret, query: text.slice(i, caret) }
}

/** The text and caret after picking `handle` for `token`: «@handle » with one space after it. */
export function applyMention(text: string, token: MentionToken, handle: string): { text: string; caret: number } {
  const after = text.slice(token.end)
  const space = after.length === 0 || !/^\s/.test(after) ? " " : ""
  const insert = `@${handle}${space}`
  return {
    text: text.slice(0, token.start) + insert + after,
    caret: token.start + insert.length + (space ? 0 : 1),
  }
}
