import { describe, expect, it } from "vitest"
import type { RookerNotification, RookerNotificationActor } from "../_types"
import { groupKey, markPagesRead, mergeNotifications, notifHref, whoArgs } from "./notifGroup"

const actor = (handle: string, displayName: string | null = null): RookerNotificationActor => ({
  uuid: `uuid-${handle}`,
  username: handle.toUpperCase(),
  handle,
  displayName,
})

const row = (over: Partial<RookerNotification> = {}): RookerNotification => ({
  kind: "reaction",
  postId: 4,
  actors: [actor("ana")],
  actorCount: 1,
  ids: [1],
  isRead: false,
  createdAt: null,
  title: null,
  body: null,
  link: null,
  ...over,
})

describe("whoArgs", () => {
  it("one player: just the name", () => {
    expect(whoArgs(row())).toEqual({ count: 1, a: "@ana", b: "", c: "", others: 0 })
  })

  it("two and three players are named in full", () => {
    const two = whoArgs(row({ actors: [actor("ana"), actor("bea", "Bea")], actorCount: 2 }))
    expect(two).toMatchObject({ count: 2, a: "@ana", b: "Bea" })
    const three = whoArgs(row({ actors: [actor("ana"), actor("bea"), actor("cai")], actorCount: 3 }))
    expect(three).toMatchObject({ count: 3, c: "@cai", others: 1 })
  })

  it("five players: the server names three, the sentence says «A, B y 3 más»", () => {
    const five = whoArgs(row({ actors: [actor("ana"), actor("bea"), actor("cai")], actorCount: 5 }))
    expect(five).toEqual({ count: 5, a: "@ana", b: "@bea", c: "@cai", others: 3 })
  })

  it("a legacy row has nobody to name", () => {
    expect(whoArgs(row({ kind: "legacy", actors: [], actorCount: 0 }))).toMatchObject({ count: 0, a: "", others: 0 })
  })
})

describe("notifHref", () => {
  it("opens the trino of a reaction, a reply or a mention in the pane over the column", () => {
    expect(notifHref(row(), "/smartrotom/rooker/notificaciones")).toBe("/smartrotom/rooker/notificaciones?p=t:4")
    expect(notifHref(row({ kind: "reply", postId: 9 }))).toBe("/smartrotom/rooker?p=t:9")
  })

  it("opens the follower's profile for a follow", () => {
    expect(notifHref(row({ kind: "follow", postId: null }))).toBe("/smartrotom/rooker/ana")
  })

  it("keeps a legacy row's stored link", () => {
    expect(notifHref(row({ kind: "legacy", postId: null, link: "/smartrotom/rooker/trino/3" }))).toBe(
      "/smartrotom/rooker/trino/3",
    )
    expect(notifHref(row({ kind: "legacy", postId: null, link: null }))).toBeNull()
  })
})

describe("groupKey and mergeNotifications", () => {
  it("groups reactions and retrinos by trino, everything else by its own id", () => {
    expect(groupKey(row())).toBe("reaction:4")
    expect(groupKey(row({ kind: "retrino" }))).toBe("retrino:4")
    expect(groupKey(row({ kind: "reply", postId: 8, ids: [7] }))).toBe("n:7")
    expect(groupKey(row({ kind: "legacy", postId: null, ids: [2] }))).toBe("n:2")
  })

  it("a row that comes back on the next page is kept once, where it was first seen", () => {
    const a = row({ ids: [1] })
    const b = row({ kind: "follow", postId: null, ids: [2] })
    expect(mergeNotifications([{ items: [a, b] }, { items: [row({ ids: [9] })] }])).toEqual([a, b])
  })
})

describe("markPagesRead", () => {
  const data = (rows: RookerNotification[], unread: number) => ({
    pageParams: [0],
    pages: [{ items: rows, total: rows.length, unread }],
  })

  it("opening a row turns it read and lowers the unread count", () => {
    const a = row({ ids: [1, 2] })
    const b = row({ kind: "follow", postId: null, ids: [3] })
    const next = markPagesRead(data([a, b], 2), new Set([2]))
    expect(next.pages[0].items.map((n) => n.isRead)).toEqual([true, false])
    expect(next.pages[0].unread).toBe(1)
  })

  it("marking everything read zeroes the count", () => {
    const next = markPagesRead(data([row(), row({ kind: "reply", ids: [5] })], 2), null)
    expect(next.pages[0].items.every((n) => n.isRead)).toBe(true)
    expect(next.pages[0].unread).toBe(0)
  })

  it("an already-read row does not move the count", () => {
    const next = markPagesRead(data([row({ isRead: true })], 0), new Set([1]))
    expect(next.pages[0].unread).toBe(0)
  })
})
