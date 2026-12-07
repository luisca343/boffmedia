import { NextRequest, NextResponse } from "next/server"
import { env } from "@/config/env"
import { cacheKey, validate, type HelixValid } from "./allowlist"

/**
 * Server-side proxy for the Twitch Helix API (plan D-06). The browser asks
 * GET /api/twitch/helix?endpoint=streams&user_login=… and this route:
 *   1. validates endpoint and params against the allow-list (400, no upstream call),
 *   2. answers from a bounded in-memory TTL map when it can,
 *   3. otherwise calls Helix with an app token the server mints and keeps.
 * The token and the client id never leave the server. Failures use one body:
 *   { error: { source: "twitch", code, status, endpoint } }
 */

export const dynamic = "force-dynamic"

const HELIX = "https://api.twitch.tv/helix"
const TOKEN_URL = "https://id.twitch.tv/oauth2/token"
const UPSTREAM_TIMEOUT_MS = 8_000
const TOKEN_EARLY_REFRESH_MS = 5 * 60_000
const CACHE_MAX_KEYS = 500

type ErrorCode = "bad_request" | "not_configured" | "upstream_unavailable" | "rate_limited" | "upstream_error"

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  not_configured: 503,
  upstream_unavailable: 503,
  rate_limited: 429,
  upstream_error: 502,
}

const dev = process.env.NODE_ENV === "development"

function fail(code: ErrorCode, endpoint: string, extraHeaders?: Record<string, string>) {
  const status = STATUS[code]
  return NextResponse.json(
    { error: { source: "twitch", code, status, endpoint } },
    { status, headers: { "Cache-Control": "no-store", ...extraHeaders } },
  )
}

// ── Response cache: endpoint + sorted params -> reduced body, bounded ──────────
type Cached = { expires: number; body: unknown }
const cache = new Map<string, Cached>()

function cacheGet(key: string): unknown | undefined {
  const hit = cache.get(key)
  if (!hit) return undefined
  if (hit.expires <= Date.now()) {
    cache.delete(key)
    return undefined
  }
  return hit.body
}

function cacheSet(key: string, body: unknown, ttlSeconds: number) {
  const now = Date.now()
  if (cache.size >= CACHE_MAX_KEYS) {
    for (const [k, v] of cache) if (v.expires <= now) cache.delete(k)
    // Still full: drop the oldest inserted keys (Map keeps insertion order).
    while (cache.size >= CACHE_MAX_KEYS) {
      const oldest = cache.keys().next()
      if (oldest.done) break
      cache.delete(oldest.value)
    }
  }
  cache.delete(key)
  cache.set(key, { expires: now + ttlSeconds * 1000, body })
}

// ── App token (client_credentials), kept in module scope ───────────────────────
type Token = { value: string; expiresAt: number }
let token: Token | null = null
let minting: Promise<string> | null = null

class UpstreamFailure extends Error {
  constructor(
    readonly code: ErrorCode,
    readonly retryAfter?: number,
  ) {
    super(code)
  }
}

async function mintToken(clientId: string, clientSecret: string): Promise<string> {
  if (dev) console.log("[twitch/helix] mint app token")
  let res: Response
  try {
    res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, grant_type: "client_credentials" }),
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch {
    throw new UpstreamFailure("upstream_unavailable")
  }
  if (res.status >= 500) throw new UpstreamFailure("upstream_unavailable")
  if (!res.ok) throw new UpstreamFailure("upstream_error")
  const data = (await res.json().catch(() => null)) as { access_token?: unknown; expires_in?: unknown } | null
  if (!data || typeof data.access_token !== "string" || typeof data.expires_in !== "number") {
    throw new UpstreamFailure("upstream_error")
  }
  token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 - TOKEN_EARLY_REFRESH_MS }
  return data.access_token
}

async function getToken(clientId: string, clientSecret: string, forceNew = false): Promise<string> {
  if (!forceNew && token && token.expiresAt > Date.now()) return token.value
  // One mint at a time: concurrent requests share the same promise.
  if (!minting) {
    minting = mintToken(clientId, clientSecret).finally(() => {
      minting = null
    })
  }
  return minting
}

// ── Helix call ─────────────────────────────────────────────────────────────────
function retryAfterSeconds(res: Response): number | undefined {
  const direct = Number(res.headers.get("Retry-After"))
  if (Number.isFinite(direct) && direct > 0) return Math.min(Math.ceil(direct), 120)
  const reset = Number(res.headers.get("Ratelimit-Reset"))
  if (Number.isFinite(reset) && reset > 0) return Math.min(Math.max(Math.ceil(reset - Date.now() / 1000), 1), 120)
  return undefined
}

async function callHelix(v: HelixValid, clientId: string, clientSecret: string): Promise<Response> {
  const url = `${HELIX}/${v.path}?${new URLSearchParams(v.query).toString()}`
  const attempt = async (bearer: string) => {
    if (dev) console.log(`[twitch/helix] GET ${v.path}?${new URLSearchParams(v.query).toString()}`)
    return fetch(url, {
      headers: { "Client-Id": clientId, Authorization: `Bearer ${bearer}` },
      cache: "no-store",
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  }
  try {
    let res = await attempt(await getToken(clientId, clientSecret))
    if (res.status === 401) {
      // The token was revoked or expired early: mint once more and retry once.
      token = null
      res = await attempt(await getToken(clientId, clientSecret, true))
    }
    return res
  } catch (e) {
    if (e instanceof UpstreamFailure) throw e
    throw new UpstreamFailure("upstream_unavailable")
  }
}

/** Helix returns `data` as an object here; only the segment list leaves the server. */
function scheduleBody(data: unknown): { data: { segments: unknown[] } } {
  const segments = (data && typeof data === "object" ? (data as { segments?: unknown }).segments : null) ?? []
  return { data: { segments: Array.isArray(segments) ? segments : [] } }
}

/** Only data, pagination and total leave the server; the follower list never does. */
function reduceBody(v: HelixValid, raw: unknown): unknown {
  const body = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>
  if (v.endpoint === "schedule") return scheduleBody(body.data)
  if (v.reduce === "total") return { total: typeof body.total === "number" ? body.total : 0 }
  const out: Record<string, unknown> = { data: Array.isArray(body.data) ? body.data : [] }
  if (body.pagination !== undefined) out.pagination = body.pagination
  if (typeof body.total === "number") out.total = body.total
  return out
}

export async function GET(req: NextRequest) {
  const params = new URLSearchParams(req.nextUrl.searchParams)
  const endpoint = params.get("endpoint")
  params.delete("endpoint")

  const v = validate(endpoint, params)
  if (!v.ok) {
    if (dev) console.log(`[twitch/helix] 400 ${endpoint ?? ""}: ${v.reason}`)
    return fail("bad_request", endpoint && endpoint.length <= 40 ? endpoint : "")
  }

  const clientId = env.TWITCH_CLIENT_ID
  const clientSecret = env.TWITCH_CLIENT_SECRET
  if (!clientId || !clientSecret) return fail("not_configured", v.endpoint)

  const key = cacheKey(v)
  const cached = cacheGet(key)
  const cacheHeaders = { "Cache-Control": `public, s-maxage=${v.ttl}` }
  if (cached !== undefined) return NextResponse.json(cached, { headers: cacheHeaders })

  let res: Response
  try {
    res = await callHelix(v, clientId, clientSecret)
  } catch (e) {
    return fail(e instanceof UpstreamFailure ? e.code : "upstream_unavailable", v.endpoint)
  }

  if (res.status === 429) {
    const retry = retryAfterSeconds(res)
    return fail("rate_limited", v.endpoint, retry ? { "Retry-After": String(retry) } : undefined)
  }
  if (res.status >= 500) return fail("upstream_unavailable", v.endpoint)
  if (res.status === 404 && v.endpoint === "schedule") {
    // A channel with no schedule is an answer, not an error (D-45).
    const empty = scheduleBody(null)
    cacheSet(key, empty, v.ttl)
    return NextResponse.json(empty, { headers: cacheHeaders })
  }
  if (!res.ok) return fail("upstream_error", v.endpoint)

  const raw: unknown = await res.json().catch(() => null)
  if (raw === null) return fail("upstream_error", v.endpoint)
  const body = reduceBody(v, raw)
  cacheSet(key, body, v.ttl)
  return NextResponse.json(body, { headers: cacheHeaders })
}
