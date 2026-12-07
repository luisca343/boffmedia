import { NextRequest, NextResponse } from "next/server"
import { env } from "@/config/env"
import { validateYoutube } from "./allowlist"

/**
 * Server-side proxy for the YouTube Data API (plan D-07). Injects YOUTUBE_API_KEY
 * (kept out of the browser bundle) and forwards only allow-listed parameters of
 * an allow-listed read resource. Usage: GET /api/youtube?resource=search&q=…
 * Failures use one body: { error: { source: "youtube", code, status, endpoint } }.
 */

const UPSTREAM_TIMEOUT_MS = 8_000
const dev = process.env.NODE_ENV === "development"

type ErrorCode = "bad_request" | "not_configured" | "quota_exceeded" | "comments_disabled" | "not_found" | "upstream_error"

const STATUS: Record<ErrorCode, number> = {
  bad_request: 400,
  not_configured: 503,
  quota_exceeded: 503,
  comments_disabled: 403,
  not_found: 404,
  upstream_error: 502,
}

function fail(code: ErrorCode, endpoint: string) {
  const status = STATUS[code]
  return NextResponse.json(
    { error: { source: "youtube", code, status, endpoint } },
    { status, headers: { "Cache-Control": "no-store" } },
  )
}

/** The `reason` of the first error Google reports, e.g. quotaExceeded. */
function upstreamReason(body: unknown): string {
  const err = (body as { error?: { errors?: Array<{ reason?: unknown }> } } | null)?.error
  const reason = err?.errors?.[0]?.reason
  return typeof reason === "string" ? reason : ""
}

function codeFor(status: number, reason: string): ErrorCode {
  if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") return "quota_exceeded"
  if (reason === "commentsDisabled") return "comments_disabled"
  if (status === 404) return "not_found"
  return "upstream_error"
}

export async function GET(req: NextRequest) {
  const params = new URLSearchParams(req.nextUrl.searchParams)
  const resource = params.get("resource") ?? "search"
  params.delete("resource")

  const v = validateYoutube(resource, params)
  if (!v.ok) {
    if (dev) console.log(`[youtube] 400 ${resource}: ${v.reason}`)
    return fail("bad_request", resource.length <= 40 ? resource : "")
  }

  const key = env.YOUTUBE_API_KEY
  if (!key) return fail("not_configured", v.resource)

  const upstreamParams = new URLSearchParams(v.query)
  upstreamParams.set("key", key)
  if (dev) console.log(`[youtube] ${v.resource} cost=${v.cost}`)

  let upstream: Response
  try {
    upstream = await fetch(`https://www.googleapis.com/youtube/v3/${v.resource}?${upstreamParams.toString()}`, {
      // soften the daily quota; content is not time-critical
      next: { revalidate: v.revalidate },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch {
    return fail("upstream_error", v.resource)
  }

  const data: unknown = await upstream.json().catch(() => null)
  if (!upstream.ok) return fail(codeFor(upstream.status, upstreamReason(data)), v.resource)
  if (data === null) return fail("upstream_error", v.resource)
  return NextResponse.json(data)
}
