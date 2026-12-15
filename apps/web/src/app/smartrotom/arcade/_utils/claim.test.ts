import { describe, expect, it } from "vitest"
import { ApiErrorCode } from "@boffmedia/shared/error-codes"
import { ApiError } from "@/services/http/core"
import { claimButtonState, isAlreadyClaimed, prizeLanding } from "./claim"

const err = (code?: string) => new ApiError({ statusCode: 409, success: false, code })

describe("isAlreadyClaimed", () => {
  it("is true only for the already-claimed code", () => {
    expect(isAlreadyClaimed(err(ApiErrorCode.ARCADE_STREAK_ALREADY_CLAIMED))).toBe(true)
    expect(isAlreadyClaimed(err("SOMETHING_ELSE"))).toBe(false)
    expect(isAlreadyClaimed(err())).toBe(false)
    expect(isAlreadyClaimed(new Error("boom"))).toBe(false)
    expect(isAlreadyClaimed(null)).toBe(false)
  })
})

describe("claimButtonState", () => {
  const ok = { signedIn: true, online: true, claimedToday: false, pending: false }

  it("is ready when signed in, online and unclaimed", () => {
    expect(claimButtonState(ok)).toBe("ready")
  })
  it("offers sign-in when signed out", () => {
    expect(claimButtonState({ ...ok, signedIn: false })).toBe("signedOut")
  })
  it("disables when offline", () => {
    expect(claimButtonState({ ...ok, online: false })).toBe("offline")
  })
  it("reads claimed once claimed, even offline", () => {
    expect(claimButtonState({ ...ok, claimedToday: true, online: false })).toBe("claimed")
  })
  it("shows pending while the request is in flight", () => {
    expect(claimButtonState({ ...ok, pending: true })).toBe("pending")
  })
})

describe("prizeLanding", () => {
  it("sends money to the Starbank", () => {
    expect(prizeLanding("money")).toBe("starbank")
    expect(prizeLanding("currency")).toBe("starbank")
  })
  it("keeps a box unopened in Cajas", () => {
    expect(prizeLanding("box")).toBe("cajas")
    expect(prizeLanding("crate")).toBe("cajas")
  })
  it("leaves items and Pokémon in Objetos, whatever the case", () => {
    expect(prizeLanding("item")).toBe("objetos")
    expect(prizeLanding("Pokemon")).toBe("objetos")
    expect(prizeLanding("something-new")).toBe("objetos")
  })
})
