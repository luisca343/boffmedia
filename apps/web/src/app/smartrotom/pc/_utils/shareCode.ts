import { BOX_THEMES, defaultTheme, type BoxTheme } from "./boxThemes"
import { POKEMON_PER_BOX } from "./constants"

/**
 * The "SRPC1" share code: `SRPC1.` + base64(UTF-8 JSON `{ v, n, t, p }`), where `p` is a
 * list of `[dex, level, shiny]`. A code is typed or pasted by another player, so decode
 * treats it as hostile: capped, shape-checked and never rendered as anything but text.
 */
export const SHARE_PREFIX = "SRPC1."
/** A full box is about 1.2 kB of base64; this leaves room and still stops a paste bomb. */
export const MAX_CODE_LENGTH = 4000
export const MAX_NAME_LENGTH = 40
const MAX_DEX = 2000
const MAX_LEVEL = 100

export interface SharedMon {
  dex: number
  level: number
  shiny: boolean
}

export interface SharedBox {
  name: string
  theme: BoxTheme
  mons: SharedMon[]
}

export type ShareError = "empty" | "prefix" | "tooLong" | "base64" | "shape"
export type ShareDecode = { ok: true; box: SharedBox } | { ok: false; error: ShareError }

/** `btoa` only speaks latin-1, and a nickname can be anything. UTF-8 first, then base64. */
function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let binary = ""
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary)
}

export function encodeShare(box: SharedBox): string {
  const payload = {
    v: 1,
    n: box.name,
    t: box.theme,
    p: box.mons.map((m) => [m.dex, m.level, m.shiny ? 1 : 0]),
  }
  try {
    return `${SHARE_PREFIX}${toBase64(JSON.stringify(payload))}`
  } catch {
    return SHARE_PREFIX
  }
}

const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max

export function decodeShare(input: string): ShareDecode {
  const code = input.trim()
  if (!code) return { ok: false, error: "empty" }
  if (code.length > MAX_CODE_LENGTH) return { ok: false, error: "tooLong" }
  if (!code.startsWith(SHARE_PREFIX)) return { ok: false, error: "prefix" }

  const body = code.slice(SHARE_PREFIX.length)
  if (!body || body.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(body)) return { ok: false, error: "base64" }

  let json: string
  try {
    const binary = atob(body)
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    json = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    return { ok: false, error: "base64" }
  }

  let data: unknown
  try {
    data = JSON.parse(json)
  } catch {
    return { ok: false, error: "shape" }
  }
  if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, error: "shape" }
  const { v, n, t, p } = data as Record<string, unknown>

  if (v !== 1 || typeof n !== "string" || n.length > MAX_NAME_LENGTH) return { ok: false, error: "shape" }
  if (typeof t !== "string" || !Array.isArray(p) || p.length > POKEMON_PER_BOX) return { ok: false, error: "shape" }

  const mons: SharedMon[] = []
  for (const row of p) {
    if (!Array.isArray(row) || row.length !== 3) return { ok: false, error: "shape" }
    const [dex, level, shiny] = row as unknown[]
    if (!isInt(dex, 1, MAX_DEX) || !isInt(level, 1, MAX_LEVEL) || (shiny !== 0 && shiny !== 1)) {
      return { ok: false, error: "shape" }
    }
    mons.push({ dex, level, shiny: shiny === 1 })
  }

  const theme = (BOX_THEMES as readonly string[]).includes(t) ? (t as BoxTheme) : defaultTheme(0)
  return { ok: true, box: { name: n.trim(), theme, mons } }
}
