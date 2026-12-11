import { describe, expect, it } from "vitest"
import { actorsOf, alreadyIn, canReceiveRequests, filterByActor, isMiembro, isSharedAccount, LIMIT_PRESETS, limitLeft, limitsFor, pendingInvites, sortMembers } from "./shared"
import type { SBInvite, SBMember } from "../_types"

const member = (over: Partial<SBMember>): SBMember => ({ name: "Ash", memberAccountId: 1, role: "MIEMBRO", isYou: false, dailyLimit: 5000, spentToday: 0, ...over })
const invite = (over: Partial<SBInvite>): SBInvite => ({ id: 1, accountId: 9, accountName: "Gremio", inviterName: "Misty", inviteeName: "Brock", dailyLimit: 5000, status: "pending", createdAt: "2026-12-11T10:00:00Z", ...over })

describe("shared account roles", () => {
  it("is shared only with more than one member", () => {
    expect(isSharedAccount({})).toBe(false)
    expect(isSharedAccount({ memberCount: 1 })).toBe(false)
    expect(isSharedAccount({ memberCount: 3 })).toBe(true)
  })
  it("recognises a Miembro and keeps them off the Pedir landing accounts", () => {
    const own = { id: 1 }
    const used = { id: 2, role: "MIEMBRO" }
    const shared = { id: 3, role: "TITULAR", memberCount: 2 }
    expect(isMiembro(used)).toBe(true)
    expect(isMiembro(shared)).toBe(false)
    expect(canReceiveRequests([own, used, shared]).map((a) => a.id)).toEqual([1, 3])
  })
})

describe("daily limit", () => {
  it("is what is left today, never negative", () => {
    expect(limitLeft({ dailyLimit: 5000, spentToday: 1200 })).toBe(3800)
    expect(limitLeft({ dailyLimit: 1000, spentToday: 1500 })).toBe(0)
    expect(limitLeft({ dailyLimit: 0, spentToday: 0 })).toBe(0)
  })
  it("does not exist for the Titular, nor for a Miembro with «Sin límite»", () => {
    expect(limitLeft({ dailyLimit: null, spentToday: 900 })).toBeNull()
  })
  it("maps the paying account to what is left, or nothing", () => {
    expect(limitsFor(7, member({ dailyLimit: 5000, spentToday: 4000 })).get(7)).toBe(1000)
    expect(limitsFor(7, member({ dailyLimit: null })).size).toBe(0)
    expect(limitsFor(null, member({})).size).toBe(0)
    expect(limitsFor(7, undefined).size).toBe(0)
  })
})

describe("members and invites", () => {
  it("lists the Titular first, then you, then the rest by name", () => {
    const sorted = sortMembers([member({ name: "Zed" }), member({ name: "Ana" }), member({ name: "Me", isYou: true }), member({ name: "Boss", role: "TITULAR" })])
    expect(sorted.map((m) => m.name)).toEqual(["Boss", "Me", "Ana", "Zed"])
  })
  it("keeps only the pending invites and blocks inviting the same player twice", () => {
    const invites = [invite({ id: 1, inviteeName: "Brock" }), invite({ id: 2, inviteeName: "Gary", status: "declined" })]
    expect(pendingInvites(invites).map((i) => i.id)).toEqual([1])
    const taken = alreadyIn([member({ name: "Ash" })], invites)
    expect(taken.has("ash")).toBe(true)
    expect(taken.has("brock")).toBe(true)
    expect(taken.has("gary")).toBe(false)
  })
})

describe("limit presets", () => {
  it("offers three amounts and «Sin límite» (null), no «solo ver» zero", () => {
    expect(LIMIT_PRESETS).toEqual([1000, 5000, 20000, null])
  })
})

describe("movements by who did them", () => {
  const rows = [{ id: 1, raw: { actorName: "Ash" } }, { id: 2, raw: { actorName: "Misty" } }, { id: 3, raw: {} }, { id: 4, raw: { actorName: "Ash" } }]
  it("lists each player once, by name", () => {
    expect(actorsOf(rows)).toEqual(["Ash", "Misty"])
  })
  it("keeps everything for null and one player's rows otherwise", () => {
    expect(filterByActor(rows, null)).toHaveLength(4)
    expect(filterByActor(rows, "Ash").map((r) => r.id)).toEqual([1, 4])
    expect(filterByActor(rows, "Brock")).toEqual([])
  })
})
