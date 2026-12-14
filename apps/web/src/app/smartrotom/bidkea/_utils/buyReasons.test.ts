import { describe, expect, it } from "vitest"
import { buyBlockedReason, type BuyState } from "./buyReasons"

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
