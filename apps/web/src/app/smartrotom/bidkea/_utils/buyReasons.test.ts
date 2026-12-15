import { describe, expect, it } from "vitest"
import { buyBlockedReason, giftBlockedReason, type BuyState, type GiftState } from "./buyReasons"

const ok: BuyState = { online: true, signedIn: true, linked: true, hasAccount: true }

describe("buyBlockedReason", () => {
  it("allows buying when nothing blocks it", () => {
    expect(buyBlockedReason(ok)).toBeNull()
  })

  it("gives one reason per case", () => {
    expect(buyBlockedReason({ ...ok, online: false })).toBe("offline")
    expect(buyBlockedReason({ ...ok, signedIn: false })).toBe("signedOut")
    expect(buyBlockedReason({ ...ok, linked: false })).toBe("unlinked")
    expect(buyBlockedReason({ ...ok, hasAccount: false })).toBe("noAccount")
  })

  it("reports the first reason in priority order when several apply", () => {
    expect(buyBlockedReason({ online: false, signedIn: false, linked: false, hasAccount: false })).toBe("offline")
    expect(buyBlockedReason({ online: true, signedIn: false, linked: false, hasAccount: false })).toBe("signedOut")
    expect(buyBlockedReason({ online: true, signedIn: true, linked: false, hasAccount: false })).toBe("unlinked")
  })

  it("does not block while the StarBank account is still unknown", () => {
    expect(buyBlockedReason({ ...ok, hasAccount: undefined })).toBeNull()
  })
})

describe("giftBlockedReason", () => {
  const ready: GiftState = { recipientUuid: "nerea", selfUuid: "me", price: 150, balance: 1000, refused: null }

  it("allows the gift when a recipient is chosen and the balance covers it", () => {
    expect(giftBlockedReason(ready)).toBeNull()
  })

  it("gives one reason per case", () => {
    expect(giftBlockedReason({ ...ready, recipientUuid: null })).toBe("noRecipient")
    expect(giftBlockedReason({ ...ready, recipientUuid: "me" })).toBe("self")
    expect(giftBlockedReason({ ...ready, refused: "unknown" })).toBe("unknown")
    expect(giftBlockedReason({ ...ready, refused: "noAccount" })).toBe("noAccount")
    expect(giftBlockedReason({ ...ready, balance: 149 })).toBe("short")
    expect(giftBlockedReason({ ...ready, refused: "gone" })).toBe("gone")
  })

  it("a withdrawn piece wins over everything; no recipient wins over the balance", () => {
    expect(giftBlockedReason({ ...ready, recipientUuid: null, balance: 0, refused: "gone" })).toBe("gone")
    expect(giftBlockedReason({ ...ready, recipientUuid: null, balance: 0 })).toBe("noRecipient")
  })

  it("does not block while the balance is still unknown", () => {
    expect(giftBlockedReason({ ...ready, balance: undefined })).toBeNull()
  })
})
