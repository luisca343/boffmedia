import { describe, it, expect } from "vitest"
import {
  BID_STEP,
  auctionRef,
  bidIssue,
  chipOfStatus,
  convokable,
  extendedEnd,
  inChip,
  minimumBid,
  outcomeOf,
  parseAmount,
  positionOf,
  priceOf,
  raised,
  sortAuctions,
  takesBids,
} from "./subastas"

const ref = (uuid: string) => ({ uuid, username: uuid })
const live = (over: Record<string, unknown> = {}) => ({ id: 0, status: "live" as const, bidder: null, bids: 0, startBid: 5000, currentBid: 0, settledTxId: null, endsAt: "2026-12-20T10:00:00Z", ...over })

describe("auctionRef", () => {
  it("pads the numeric id to four digits", () => {
    expect(auctionRef(4)).toBe("S-0004")
    expect(auctionRef(123)).toBe("S-0123")
    expect(auctionRef(12345)).toBe("S-12345")
  })
})

describe("minimumBid and priceOf", () => {
  it("asks the start price for the first bid and the leading bid plus the step after", () => {
    expect(minimumBid(live())).toBe(5000)
    expect(minimumBid(live({ bidder: ref("a"), currentBid: 5500, bids: 2 }))).toBe(5500 + BID_STEP)
  })
  it("shows the start price until somebody bids", () => {
    expect(priceOf(live())).toBe(5000)
    expect(priceOf(live({ bidder: ref("a"), currentBid: 5500 }))).toBe(5500)
  })
})

describe("takesBids", () => {
  const ends = Date.parse("2026-12-20T10:00:00Z")
  it("takes bids only while live and before the closing time", () => {
    expect(takesBids(live(), ends - 1)).toBe(true)
    expect(takesBids(live(), ends)).toBe(false)
    expect(takesBids(live({ status: "closed" }), ends - 1)).toBe(false)
    expect(takesBids(live({ status: "cancelled" }), ends - 1)).toBe(false)
  })
})

describe("outcomeOf", () => {
  it("tells sold, unsold, empty and cancelled apart", () => {
    expect(outcomeOf(live())).toBe("live")
    expect(outcomeOf(live({ status: "closed", bids: 3, settledTxId: 9 }))).toBe("sold")
    expect(outcomeOf(live({ status: "closed", bids: 3, settledTxId: null }))).toBe("unsold")
    expect(outcomeOf(live({ status: "closed", bids: 0 }))).toBe("empty")
    expect(outcomeOf(live({ status: "cancelled", bids: 3 }))).toBe("cancelled")
  })
})

describe("positionOf", () => {
  const led = live({ bidder: ref("me"), bids: 2, currentBid: 5400 })
  const other = live({ bidder: ref("them"), bids: 2, currentBid: 5600 })
  it("reads leading, outbid and bystander on a live auction", () => {
    expect(positionOf(led, "me", ["me"])).toBe("leading")
    expect(positionOf(other, "me", ["me", "them"])).toBe("outbid")
    expect(positionOf(other, "me", ["them"])).toBe("bystander")
    expect(positionOf(other, null, ["me"])).toBe("none")
  })
  it("reads won only for the leader of a sold auction", () => {
    const sold = { ...led, status: "closed" as const, settledTxId: 4 }
    expect(positionOf(sold, "me", ["me"])).toBe("won")
    expect(positionOf({ ...other, status: "closed" as const, settledTxId: 4 }, "me", ["me", "them"])).toBe("lost")
    expect(positionOf({ ...led, status: "closed" as const, settledTxId: null }, "me", ["me"])).toBe("lost")
    expect(positionOf({ ...other, status: "closed" as const, settledTxId: 4 }, "me", ["them"])).toBe("none")
  })
})

describe("chips", () => {
  it("puts live ones under En curso, the rest under Cerradas and own bids under Con pujas tuyas", () => {
    expect(inChip("curso", { status: "live" }, "bystander")).toBe(true)
    expect(inChip("curso", { status: "closed" }, "won")).toBe(false)
    expect(inChip("cerradas", { status: "cancelled" }, "none")).toBe(true)
    expect(inChip("mias", { status: "live" }, "outbid")).toBe(true)
    expect(inChip("mias", { status: "closed" }, "won")).toBe(true)
    expect(inChip("mias", { status: "live" }, "bystander")).toBe(false)
  })
  it("opens a linked auction under the chip a reader would look for it", () => {
    expect(chipOfStatus({ status: "live" })).toBe("curso")
    expect(chipOfStatus({ status: "closed" })).toBe("cerradas")
  })
})

describe("sortAuctions", () => {
  it("lists live ones first by soonest end, then closed ones newest first", () => {
    const items = [
      live({ id: 1, status: "closed", endsAt: "2026-12-01T00:00:00Z" }),
      live({ id: 2, endsAt: "2026-12-25T00:00:00Z" }),
      live({ id: 3, status: "closed", endsAt: "2026-12-10T00:00:00Z" }),
      live({ id: 4, endsAt: "2026-12-15T00:00:00Z" }),
    ]
    expect(sortAuctions(items).map((s) => s.id)).toEqual([4, 2, 3, 1])
  })
})

describe("parseAmount", () => {
  it("accepts whole numbers with thousands marks", () => {
    expect(parseAmount("5500")).toBe(5500)
    expect(parseAmount("5.500")).toBe(5500)
    expect(parseAmount(" 5 500 ")).toBe(5500)
  })
  it("rejects anything else", () => {
    expect(parseAmount("")).toBeNull()
    expect(parseAmount("abc")).toBeNull()
    expect(parseAmount("-5")).toBeNull()
    expect(parseAmount("12e3")).toBeNull()
  })
})

describe("bidIssue", () => {
  it("names the first reason a bid cannot go, with the exact figures", () => {
    expect(bidIssue("", 5000, 9000)).toEqual({ kind: "empty" })
    expect(bidIssue("abc", 5000, 9000)).toEqual({ kind: "notNumber" })
    expect(bidIssue("0", 5000, 9000)).toEqual({ kind: "notNumber" })
    expect(bidIssue("4800", 5000, 9000)).toEqual({ kind: "belowMinimum", minimum: 5000 })
    expect(bidIssue("9500", 5000, 9000)).toEqual({ kind: "overBalance", missing: 500 })
  })
  it("passes a bid at the minimum that the balance covers", () => {
    expect(bidIssue("5000", 5000, 5000)).toBeNull()
    expect(bidIssue("5.200", 5000, 9000)).toBeNull()
  })
})

describe("raised", () => {
  it("adds the step to the entry, or to the minimum when the entry is below it or not a number", () => {
    expect(raised("5200", 5000, 200)).toBe(5400)
    expect(raised("100", 5000, 500)).toBe(5500)
    expect(raised("", 5000, 1000)).toBe(6000)
  })
})

describe("extendedEnd", () => {
  const day = 86_400_000
  it("counts from the later of the end and now", () => {
    expect(extendedEnd(1000 * day, 500 * day, 3)).toBe(1003 * day)
    expect(extendedEnd(400 * day, 500 * day, 1)).toBe(501 * day)
  })
})

describe("convokable", () => {
  it("keeps ownerless vacant or seized plots with an id", () => {
    const plots = [
      { id: 1, owner: null, status: "vacante" },
      { id: 2, owner: null, status: "embargada" },
      { id: 3, owner: { uuid: "x" }, status: "vacante" },
      { id: 4, owner: null, status: "subasta" },
      { id: null, owner: null, status: "vacante" },
    ]
    expect(convokable(plots).map((p) => p.id)).toEqual([1, 2])
  })
})
