import type { ChatState } from "@/components/smartrotom/behavior/media/regionState"

export interface ChatMsg {
  id: string
  user: string
  color?: string
  msg: string
  mod?: boolean
  verified?: boolean
  /** Twitch user id from the IRC `user-id` tag; matches the server creators set (D-45). */
  userId?: string
  system?: boolean
  you?: boolean
}

/** The chat panel's surface, which every name colour is read against. */
const SURFACE = "#0c1220"
const MIN_CONTRAST = 4.5

// ── Name colours (D-21) ────────────────────────────────────────────────────────

function parseHex(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function luminance([r, g, b]: [number, number, number]): number {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
}

export function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4
  h /= 6
  return [h, s, l]
}

function hslToRgb([h, s, l]: [number, number, number]): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255)
    return [v, v, v]
  }
  const hue = (p: number, q: number, t: number) => {
    let x = t
    if (x < 0) x += 1
    if (x > 1) x -= 1
    if (x < 1 / 6) return p + (q - p) * 6 * x
    if (x < 1 / 2) return q
    if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6
    return p
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return [Math.round(hue(p, q, h + 1 / 3) * 255), Math.round(hue(p, q, h) * 255), Math.round(hue(p, q, h - 1 / 3) * 255)]
}

const toHex = ([r, g, b]: [number, number, number]) =>
  `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`

/**
 * Twitch lets chatters pick dark colours that fail on a dark panel. Keep the hue
 * and lighten in HSL until the name reads at least 4.5:1 on the chat surface
 * (D-21). An absent or malformed colour falls back to a hash of the name,
 * through the same clamp.
 */
export function readableNameColor(color: string | undefined, name: string): string {
  let rgb = color ? parseHex(color) : null
  if (!rgb) {
    let h = 0
    for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 360
    rgb = hslToRgb([h / 360, 0.7, 0.68])
  }
  const surface = parseHex(SURFACE) as [number, number, number]
  if (contrastRatio(rgb, surface) >= MIN_CONTRAST) return toHex(rgb)
  const [h, s, l0] = rgbToHsl(rgb)
  let l = l0
  while (l < 1) {
    l = Math.min(1, l + 0.02)
    const next = hslToRgb([h, s, l])
    if (contrastRatio(next, surface) >= MIN_CONTRAST) return toHex(next)
  }
  return "#ffffff"
}

// ── IRC ────────────────────────────────────────────────────────────────────────

interface ParsedLine {
  tags: Record<string, string>
  command: string
  nick?: string
  text?: string
}

function parseLine(line: string): ParsedLine | null {
  let rest = line
  const tags: Record<string, string> = {}
  if (rest[0] === "@") {
    const sp = rest.indexOf(" ")
    for (const kv of rest.slice(1, sp).split(";")) {
      const eq = kv.indexOf("=")
      tags[kv.slice(0, eq)] = kv.slice(eq + 1)
    }
    rest = rest.slice(sp + 1)
  }
  let nick: string | undefined
  if (rest[0] === ":") {
    const sp = rest.indexOf(" ")
    nick = rest.slice(1, sp).split("!")[0]
    rest = rest.slice(sp + 1)
  }
  const sp = rest.indexOf(" ")
  const command = sp === -1 ? rest : rest.slice(0, sp)
  const params = sp === -1 ? "" : rest.slice(sp + 1)
  const colon = params.indexOf(" :")
  const text = colon === -1 ? undefined : params.slice(colon + 2)
  return { tags, command, nick, text }
}

let seq = 0

/**
 * Pure parse of a single IRC line into a ChatMsg (PRIVMSG / USERNOTICE), or
 * null for anything else (PING/JOIN/CAP...). Exported for unit testing.
 */
export function parseChatMessage(line: string): ChatMsg | null {
  const p = parseLine(line)
  if (!p) return null
  if (p.command === "PRIVMSG") {
    const user = p.tags["display-name"] || p.nick || "anónimo"
    const badges = p.tags["badges"] ?? ""
    return {
      id: p.tags["id"] || `m${seq++}`,
      user,
      color: readableNameColor(p.tags["color"], user),
      msg: p.text ?? "",
      mod: /moderator|broadcaster/.test(badges),
      verified: /partner/.test(badges),
      userId: p.tags["user-id"] || undefined,
    }
  }
  if (p.command === "USERNOTICE") {
    const sys = p.tags["system-msg"]
    if (sys) return { id: p.tags["id"] || `s${seq++}`, user: "", msg: sys.replace(/\\s/g, " "), system: true }
  }
  return null
}

// ── Connection with backoff ────────────────────────────────────────────────────

/** Wait before reconnect attempt n (1-based): 1, 2, 5, 10, then 20 s for every later one. */
export const BACKOFF_MS = [1_000, 2_000, 5_000, 10_000, 20_000] as const
/** After this many failed attempts in a row the connection gives up and reads "closed". */
export const MAX_ATTEMPTS = 8

export function backoffDelay(attempt: number): number {
  return BACKOFF_MS[Math.min(Math.max(attempt, 1), BACKOFF_MS.length) - 1]
}

export interface ChatConnection {
  /** Stops for good, no reconnect. */
  close: () => void
  /** Starts again from attempt 0 (the Reintentar button). */
  reconnect: () => void
}

/**
 * Connect to Twitch chat anonymously (justinfan login: read only, no auth) and
 * stream parsed messages. A dropped socket reconnects with backoff and an
 * attempt counter; the caller keeps its messages across reconnects. Sending
 * needs a `chat:edit` OAuth token, so the composer is not part of phase 1.
 */
export function connectTwitchChat(
  channel: string,
  onMessage: (m: ChatMsg) => void,
  onState: (s: ChatState) => void,
): ChatConnection {
  if (typeof window === "undefined" || typeof WebSocket === "undefined") {
    return { close: () => {}, reconnect: () => {} }
  }
  let ws: WebSocket | null = null
  let timer: ReturnType<typeof setTimeout> | null = null
  let attempt = 0
  let stopped = false

  const clearTimer = () => {
    if (timer) clearTimeout(timer)
    timer = null
  }

  const failed = () => {
    if (stopped) return
    attempt += 1
    if (attempt > MAX_ATTEMPTS) {
      onState({ kind: "closed" })
      return
    }
    onState({ kind: "reconnecting", attempt })
    clearTimer()
    timer = setTimeout(open, backoffDelay(attempt))
  }

  function open() {
    clearTimer()
    let socket: WebSocket
    try {
      socket = new WebSocket("wss://irc-ws.chat.twitch.tv:443")
    } catch {
      failed()
      return
    }
    ws = socket
    let settled = false
    const fail = () => {
      if (settled || ws !== socket) return
      settled = true
      failed()
    }

    socket.onopen = () => {
      socket.send("CAP REQ :twitch.tv/tags twitch.tv/commands")
      socket.send("PASS SCHMOOPIIE")
      socket.send(`NICK justinfan${Math.floor(Math.random() * 99999)}`)
      socket.send(`JOIN #${channel.toLowerCase()}`)
      attempt = 0
      onState({ kind: "open" })
    }
    socket.onmessage = (ev) => {
      for (const raw of String(ev.data).split("\r\n")) {
        if (!raw) continue
        if (raw.startsWith("PING")) {
          socket.send("PONG :tmi.twitch.tv")
          continue
        }
        if (raw.includes(" RECONNECT")) {
          socket.close()
          continue
        }
        const msg = parseChatMessage(raw)
        if (msg) onMessage(msg)
      }
    }
    socket.onclose = fail
    socket.onerror = fail
  }

  const shut = () => {
    clearTimer()
    const socket = ws
    ws = null
    try {
      socket?.close()
    } catch {
      // already closing
    }
  }

  onState({ kind: "connecting" })
  open()

  return {
    close: () => {
      stopped = true
      shut()
    },
    reconnect: () => {
      shut()
      stopped = false
      attempt = 0
      onState({ kind: "connecting" })
      open()
    },
  }
}
