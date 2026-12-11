import { describe, expect, it } from "vitest"
import type { StarBankPaymentRequest } from "@boffmedia/shared"
import { incomingPending, outgoingGroups, requestBlockers, requestFigures, splitShares } from "./requests"

const draft = { split: true, payers: 2, amount: 100, includeMe: false, hasAccount: true, offline: false }

// The generated model types direction/status as enum objects; the wire carries plain strings.
function req(o: Record<string, unknown>): StarBankPaymentRequest {
  return {
    id: 1, groupId: "g1", direction: "outgoing", status: "pending", amount: 10, concept: "x",
    requesterName: "Yo", payerName: "Ash", createdAt: "2026-12-01T10:00:00Z", resolvedAt: null,
    paidTransactionId: null, canRemind: true, ...o,
  } as unknown as StarBankPaymentRequest
}

describe("splitShares", () => {
  it("splits equally and leaves the remainder with the requester", () => {
    expect(splitShares(100, 3, false)).toEqual({ n: 3, each: 33, left: 1, mine: 1 })
  })
  it("counts the requester when Contarme is on, who also keeps the remainder", () => {
    expect(splitShares(100, 3, true)).toEqual({ n: 4, each: 25, left: 0, mine: 25 })
    expect(splitShares(10, 2, true)).toEqual({ n: 3, each: 3, left: 1, mine: 4 })
  })
  it("never divides by zero", () => {
    expect(splitShares(50, 0, false)).toEqual({ n: 1, each: 50, left: 0, mine: 0 })
  })
})

describe("requestBlockers", () => {
  it("is empty for a valid split", () => {
    expect(requestBlockers(draft)).toEqual([])
  })
  it("asks for people, then the total, then a bigger total", () => {
    expect(requestBlockers({ ...draft, payers: 0, amount: 0 })).toEqual(["noPeople", "amountSplit"])
    expect(requestBlockers({ ...draft, amount: 2, includeMe: true })).toEqual(["tooSmall"])
  })
  it("uses the plain-request keys outside a split", () => {
    expect(requestBlockers({ ...draft, split: false, payers: 0, amount: 0 })).toEqual(["payer", "amount"])
  })
  it("blocks offline and a missing account", () => {
    expect(requestBlockers({ ...draft, offline: true, hasAccount: false })).toEqual(["noAccount", "offline"])
  })
})

describe("request figures and groups", () => {
  const rows = [
    req({ id: 1, amount: 30 }),
    req({ id: 2, groupId: "g2", amount: 20, status: "paid" }),
    req({ id: 3, groupId: "g3", direction: "incoming", amount: 15 }),
    req({ id: 4, groupId: "g4", direction: "incoming", amount: 5, status: "declined" }),
  ]
  it("sums only pending requests by direction", () => {
    expect(requestFigures(rows)).toEqual({ owed: { amount: 30, count: 1 }, toPay: { amount: 15, count: 1 } })
    expect(incomingPending(rows).map((r) => r.id)).toEqual([3])
  })
  it("lists a group while something is pending and keeps resolved members for the chips", () => {
    const split = [req({ id: 5, groupId: "s", status: "paid" }), req({ id: 6, groupId: "s" }), req({ id: 7, groupId: "done", status: "paid" })]
    const groups = outgoingGroups(split)
    expect(groups).toHaveLength(1)
    expect(groups[0]).toMatchObject({ groupId: "s", split: true })
    expect(groups[0].requests).toHaveLength(2)
    expect(groups[0].pending.map((r) => r.id)).toEqual([6])
  })
})
