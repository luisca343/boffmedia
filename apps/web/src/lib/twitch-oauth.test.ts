import { describe, expect, it } from "vitest"
import { decodeLinkContext, encodeLinkContext, resolveReturnTo } from "./twitch-oauth"

describe("resolveReturnTo (SA-10 allow-list)", () => {
  it("keeps the allowed route", () => {
    expect(resolveReturnTo("/perfil")).toBe("/perfil")
  })

  it("falls back to /perfil for anything else", () => {
    for (const value of ["/perfil/", "/perfil?x=1", "//evil.example", "https://evil.example", "/admin", "", null, undefined]) {
      expect(resolveReturnTo(value)).toBe("/perfil")
    }
  })
})

describe("link context cookie", () => {
  it("round-trips consent and returnTo", () => {
    const ctx = { state: "0b9c1c3e-1111-4222-8333-444455556666", wallConsent: true, returnTo: "/perfil" as const }
    expect(decodeLinkContext(encodeLinkContext(ctx))).toEqual(ctx)
    expect(decodeLinkContext(encodeLinkContext({ ...ctx, wallConsent: false }))?.wallConsent).toBe(false)
  })

  it("rejects a malformed value and re-checks the allow-list on decode", () => {
    expect(decodeLinkContext(undefined)).toBeNull()
    expect(decodeLinkContext("state")).toBeNull()
    expect(decodeLinkContext("state.2./perfil")).toBeNull()
    expect(decodeLinkContext("state.1.%E0%A4%A")).toBeNull()
    expect(decodeLinkContext(`state.1.${encodeURIComponent("https://evil.example")}`)?.returnTo).toBe("/perfil")
  })
})
