import type { Pane } from "../_types"

/**
 * The reading pane's address: ONE search param, `p`, on whichever column is open.
 *
 *   p=t:<id>       a thread        p=u:<handle>   a trainer's profile
 *   p=l:<handle>:seguidores | l:<handle>:siguiendo   a trainer's follow list
 *
 * Anything that is not exactly one of those is `null`, so a hand-edited or stale link
 * opens the idle pane instead of breaking the page. Ids are plain positive integers and
 * handles use the server's charset (`^[a-z0-9_]{3,32}$`, lowercase only).
 */
export const PANE_PARAM = "p"

const ID_RE = /^[1-9][0-9]{0,9}$/
const HANDLE_RE = /^[a-z0-9_]{3,32}$/

export function parsePane(raw: string | null | undefined): Pane | null {
  if (!raw) return null
  const sep = raw.indexOf(":")
  if (sep < 0) return null
  const kind = raw.slice(0, sep)
  const value = raw.slice(sep + 1)
  if (kind === "t" && ID_RE.test(value)) return { kind: "thread", id: Number(value) }
  if (kind === "u" && HANDLE_RE.test(value)) return { kind: "profile", handle: value }
  if (kind === "l") {
    const cut = value.indexOf(":")
    if (cut < 0) return null
    const handle = value.slice(0, cut)
    const tab = value.slice(cut + 1)
    if (HANDLE_RE.test(handle) && (tab === "seguidores" || tab === "siguiendo")) {
      return { kind: "list", handle, tab }
    }
  }
  return null
}

export function serializePane(pane: Pane): string {
  if (pane.kind === "thread") return `t:${pane.id}`
  if (pane.kind === "list") return `l:${pane.handle}:${pane.tab}`
  return `u:${pane.handle}`
}

export function samePane(a: Pane | null, b: Pane | null): boolean {
  if (!a || !b) return a === b
  return serializePane(a) === serializePane(b)
}
