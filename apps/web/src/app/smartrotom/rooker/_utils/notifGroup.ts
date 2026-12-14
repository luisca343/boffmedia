import type { InfiniteData } from "@tanstack/react-query"
import type { RookerNotification, RookerNotificationActor, RookerNotificationList } from "../_types"

const ROOT = "/smartrotom/rooker"

/** What a player is called in a sentence: their display name, else the handle, else the username. */
export function actorName(a: RookerNotificationActor): string {
  return a.displayName || (a.handle ? `@${a.handle}` : a.username)
}

/**
 * The arguments of the `notifications.who` plural message: «A», «A y B», «A, B y C» or
 * «A, B y N más». The server names at most three players and the real count, so «N más»
 * is the count minus the two named, never a guess from the loaded rows.
 */
export type WhoArgs = {
  count: number
  a: string
  b: string
  c: string
  others: number
}

export function whoArgs(n: Pick<RookerNotification, "actors" | "actorCount">): WhoArgs {
  const names = n.actors.map(actorName)
  const count = Math.max(n.actorCount, names.length)
  return {
    count,
    a: names[0] ?? "",
    b: names[1] ?? "",
    c: names[2] ?? "",
    others: Math.max(count - 2, 0),
  }
}

/**
 * Where a row goes when opened. A reaction, retrino, reply or mention opens the trino it is
 * about (in the pane over `column`), a follow opens the follower's profile column, and a
 * legacy row keeps whatever link it was stored with (rewritten by `notifLink`).
 */
export function notifHref(n: RookerNotification, column: string = ROOT): string | null {
  if (n.kind === "legacy") return n.link
  if (n.kind === "follow") {
    const handle = n.actors[0]?.handle
    return handle ? `${ROOT}/${handle}` : null
  }
  return n.postId === null ? null : `${column}?p=t:${n.postId}`
}

/** A stable identity for a row: grouped kinds by trino, everything else by its own notification. */
export function groupKey(n: Pick<RookerNotification, "kind" | "postId" | "ids">): string {
  if ((n.kind === "reaction" || n.kind === "retrino") && n.postId !== null) return `${n.kind}:${n.postId}`
  return `n:${n.ids[0]}`
}

/**
 * Flattens the pages of the inbox once per row. The API pages by offset, so a new
 * notification shifts the window and the same row can come back on the next page; the
 * first occurrence wins.
 */
export function mergeNotifications(pages: ReadonlyArray<{ items: ReadonlyArray<RookerNotification> }> | undefined) {
  const seen = new Set<string>()
  const out: RookerNotification[] = []
  for (const page of pages ?? []) {
    for (const item of page.items) {
      const key = groupKey(item)
      if (seen.has(key)) continue
      seen.add(key)
      out.push(item)
    }
  }
  return out
}

/**
 * The cached inbox after some rows were opened (`opened` = their ids) or all were marked
 * (`null`). Rows turn read in place and the unread count drops by the rows that flipped;
 * the refetch that follows replaces both with the server's numbers.
 */
export function markPagesRead(
  data: InfiniteData<RookerNotificationList>,
  opened: ReadonlySet<number> | null,
): InfiniteData<RookerNotificationList> {
  const flips = (n: RookerNotification) => !n.isRead && (opened === null || n.ids.some((id) => opened.has(id)))
  const flipped = new Set<string>()
  for (const page of data.pages) for (const n of page.items) if (flips(n)) flipped.add(groupKey(n))
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      unread: opened === null ? 0 : Math.max(0, page.unread - flipped.size),
      items: page.items.map((n) => (flips(n) ? { ...n, isRead: true } : n)),
    })),
  }
}
