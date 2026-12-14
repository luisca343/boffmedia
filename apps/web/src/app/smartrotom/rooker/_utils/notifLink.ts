const ROOT = "/smartrotom/rooker"

/**
 * Rooker's stored notification links predate the reading pane: a reply points at
 * `/smartrotom/rooker/trino/<id>` and a follow at `/smartrotom/rooker/perfil/<handle>`.
 * Rewritten here, at read time, to where those things live now — a profile is a column,
 * a trino is the pane over whichever column is open (`column`, a pathname). Anything
 * else (another app's link, an unknown shape) comes back untouched.
 */
export function notifLink(link: string, column: string = ROOT): string {
  const profile = /^\/smartrotom\/rooker\/perfil\/([A-Za-z0-9_]+)\/?$/.exec(link)
  if (profile) return `${ROOT}/${profile[1].toLowerCase()}`
  const trino = /^\/smartrotom\/rooker\/trino\/([1-9][0-9]*)\/?$/.exec(link)
  if (trino) return `${column}?p=t:${trino[1]}`
  return link
}
