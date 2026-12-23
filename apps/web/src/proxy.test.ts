import { describe, expect, it } from "vitest"
import { NextRequest } from "next/server"
import { proxy } from "./proxy"
import { PATHNAME_HEADER, scopeForPathname } from "./i18n/scopes"

const request = (url: string, headers?: Record<string, string>) =>
  new NextRequest(new Request(url, { headers }))

// `x-middleware-request-<name>` is how a rewrite's `request.headers` reach the
// server component that calls `headers()`.
const publishedPathname = (res: Response | undefined) =>
  res?.headers.get(`x-middleware-request-${PATHNAME_HEADER}`)

describe("proxy", () => {
  it.each([
    "/Pixelmon-1.21.1-9.4.3-universal.jar",
    "/smartrotom/packs/Pixelmon-1.21.1-9.4.3-universal.jar",
    "/%50ixelmon-1.21.1-9.4.3-universal%2EJAR",
  ])("blocks the server JAR before static file serving at %s", async (path) => {
    const res = await proxy(request("https://boffmedia.es" + path))
    expect(res?.status).toBe(404)
  })

  it("publishes the pathname so route-scoped messages engage", async () => {
    const res = await proxy(request("https://boffmedia.es/smartrotom/pokedex/entrada/25"))
    expect(publishedPathname(res)).toBe("/smartrotom/pokedex/entrada/25")
  })

  it("overwrites a client-sent header — it must not pick the namespaces", async () => {
    const res = await proxy(
      request("https://boffmedia.es/torneos", { [PATHNAME_HEADER]: "/smartrotom/pokedex" }),
    )
    expect(publishedPathname(res)).toBe("/torneos")
  })

  it("skips static files and _next without rewriting", async () => {
    expect(await proxy(request("https://boffmedia.es/logo.png"))).toBeUndefined()
    expect(await proxy(request("https://boffmedia.es/_next/static/x"))).toBeUndefined()
  })

  it.each([
    ["SMARTROTOM.BOFFMEDIA.ES.:443", "/pokedex", "/smartrotom/pokedex"],
    ["battlesim.ficuslab.es", "/", "/battlesim"],
    ["smartrotom.local.boffmedia.es:3000", "/apiario", "/smartrotom/apiario"],
    ["battlesim.localhost:3000", "/teams/api", "/battlesim/teams/api"],
  ])("rewrites %s%s to %s", async (host, pathname, destination) => {
    const response = await proxy(request(`https://boffmedia.es${pathname}?page=2`, { host }))
    const rewrite = new URL(response!.headers.get("x-middleware-rewrite")!)
    expect(rewrite.pathname).toBe(destination)
    expect(rewrite.search).toBe("?page=2")
    expect(publishedPathname(response)).toBe(destination)
  })

  it.each([
    ["www.boffmedia.es", "/pokedex"],
    ["unknown.boffmedia.es", "/pokedex"],
    ["smartrotom.other.example", "/pokedex"],
    ["smartrotom.boffmedia.es:65536", "/pokedex"],
    ["smartrotom.boffmedia.es", "/api"],
    ["battlesim.boffmedia.es", "/api/auth/session"],
    ["smartrotom.boffmedia.es", "/smartrotom/pokedex"],
  ])("keeps the original route for %s%s", async (host, pathname) => {
    const response = await proxy(request(`https://boffmedia.es${pathname}`, { host }))
    expect(response?.headers.has("x-middleware-rewrite")).toBe(false)
    expect(publishedPathname(response)).toBe(pathname)
  })

  it("scopes server translations using the path the proxy actually renders", async () => {
    const res = await proxy(request("https://smartrotom.boffmedia.es/pokedex/entrada/25", { host: "smartrotom.boffmedia.es" }))
    const pathname = publishedPathname(res) ?? ""
    expect(pathname).toBe("/smartrotom/pokedex/entrada/25")
    expect(scopeForPathname(pathname)).toBe("/smartrotom/pokedex")
  })
})
