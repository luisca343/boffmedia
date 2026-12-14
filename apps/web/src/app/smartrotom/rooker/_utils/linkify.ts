/**
 * Splits a trino's text into plain text, #etiquetas and @menciones.
 *
 * Punctuation that follows a token is never part of it: the run of tag characters
 * ends where the letters, digits and underscores end, so `#nido,` links `#nido` and
 * `@leya.` links `@leya`, leaving the comma and the full stop as text.
 *
 * - A tag uses the server's own charset (`parseHashtags`: `#` plus 1-64 letters, digits
 *   or underscores, accents included) so what is linked is what is indexed.
 * - A mention is a handle (`^[a-z0-9_]{3,32}$`, matched case-insensitively and lowered
 *   for the link). It must NOT follow a word character, so an e-mail address
 *   (`leya@correo.com`) is left alone.
 */
export type LinkSegment =
  | { type: "text"; value: string }
  | { type: "tag"; value: string; tag: string }
  | { type: "mention"; value: string; handle: string }

const TOKEN = /(?<![\p{L}\p{N}_.%+-])@([A-Za-z0-9_]+)|#([\p{L}\p{N}_]{1,64})/gu
const HANDLE = /^[a-z0-9_]{3,32}$/

export function linkify(text: string): LinkSegment[] {
  const out: LinkSegment[] = []
  const push = (value: string) => {
    if (!value) return
    const last = out[out.length - 1]
    if (last?.type === "text") last.value += value
    else out.push({ type: "text", value })
  }

  let at = 0
  for (const m of text.matchAll(TOKEN)) {
    const index = m.index ?? 0
    push(text.slice(at, index))
    at = index + m[0].length
    if (m[1] !== undefined) {
      const handle = m[1].toLowerCase()
      if (HANDLE.test(handle)) out.push({ type: "mention", value: m[0], handle })
      else push(m[0])
    } else {
      out.push({ type: "tag", value: m[0], tag: m[2] })
    }
  }
  push(text.slice(at))
  return out
}
