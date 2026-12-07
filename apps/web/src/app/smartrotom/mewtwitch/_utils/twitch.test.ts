import { describe, expect, it, vi, afterEach } from "vitest"
import { compactCount, elapsedHm, liveClock, twitchThumb, uptimeClock } from "./twitch"
import { formatDuration, formatSeconds, parseDuration } from "./format"
import {
  BACKOFF_MS,
  MAX_ATTEMPTS,
  backoffDelay,
  contrastRatio,
  parseChatMessage,
  readableNameColor,
} from "../_services/twitchChat"

describe("twitchThumb", () => {
  it("fills width/height placeholders", () => {
    expect(twitchThumb("https://x/{width}x{height}.jpg", 640, 360)).toBe("https://x/640x360.jpg")
  })
  it("fills the %-prefixed placeholders videos use", () => {
    expect(twitchThumb("https://x/thumb-%{width}x%{height}.jpg", 160, 90)).toBe("https://x/thumb-160x90.jpg")
  })
  it("is safe on undefined", () => {
    expect(twitchThumb(undefined)).toBe("")
  })
})

describe("compactCount", () => {
  it("formats K and M with comma decimals", () => {
    expect(compactCount(32_400)).toBe("32,4 K")
    expect(compactCount(1_200_000)).toBe("1,2 M")
    expect(compactCount(812)).toBe("812")
  })
})

describe("uptime and clocks", () => {
  afterEach(() => vi.useRealTimers())
  it("is safe on empty", () => {
    expect(uptimeClock(undefined)).toBe("")
    expect(liveClock(undefined)).toBe("")
  })
  it("writes the directory time as h:mm and the strip clock as h:mm:ss", () => {
    const now = new Date("2026-07-12T18:00:00Z").getTime()
    expect(uptimeClock("2026-07-12T14:18:00Z", now)).toBe("3:42")
    expect(liveClock("2026-07-12T15:45:52Z", now)).toBe("2:14:08")
    expect(liveClock("2026-07-12T17:59:30Z", now)).toBe("0:00:30")
  })
  it("measures time on air between two instants", () => {
    const until = new Date("2026-07-12T18:02:00Z").getTime()
    expect(elapsedHm("2026-07-12T15:00:00Z", until)).toEqual({ h: 3, m: 2 })
  })
})

describe("Helix durations", () => {
  it("parses and writes 1h2m30s", () => {
    expect(parseDuration("1h2m30s")).toEqual({ h: 1, m: 2, s: 30 })
    expect(formatDuration("3h12m40s")).toBe("3:12:40")
    expect(formatDuration("2m5s")).toBe("2:05")
    expect(formatDuration(undefined)).toBe("0:00")
  })
  it("writes a clip's seconds", () => {
    expect(formatSeconds(30)).toBe("0:30")
    expect(formatSeconds(75.4)).toBe("1:15")
  })
})

describe("parseChatMessage (IRC)", () => {
  it("parses a PRIVMSG with tags", () => {
    const line =
      "@badges=moderator/1;color=#1E90FF;display-name=Foo;id=abc :foo!foo@foo.tmi.twitch.tv PRIVMSG #chan :hola mundo"
    const m = parseChatMessage(line)
    expect(m).toMatchObject({ id: "abc", user: "Foo", msg: "hola mundo", mod: true })
  })
  it("falls back to a deterministic readable colour when none is given", () => {
    const line = "@display-name=Bar;id=x :bar!bar@bar.tmi.twitch.tv PRIVMSG #chan :hey"
    const m = parseChatMessage(line)
    expect(m?.color).toMatch(/^#[0-9a-f]{6}$/)
    expect(parseChatMessage(line)?.color).toBe(m?.color)
  })
  it("marks partner badge as verified", () => {
    const line = "@badges=partner/1;display-name=V;id=y :v!v@v.tmi.twitch.tv PRIVMSG #c :hi"
    expect(parseChatMessage(line)?.verified).toBe(true)
  })
  it("keeps the user-id tag so a line can be matched to a linked creator", () => {
    const line = "@display-name=Foo;id=abc;user-id=12345 :foo!foo@foo.tmi.twitch.tv PRIVMSG #chan :hola"
    expect(parseChatMessage(line)?.userId).toBe("12345")
    expect(parseChatMessage("@display-name=Bar;id=x :bar!bar@bar.tmi.twitch.tv PRIVMSG #chan :hey")?.userId).toBeUndefined()
  })
  it("maps USERNOTICE system messages", () => {
    const line = "@system-msg=User\\ssubscribed!;id=z :tmi.twitch.tv USERNOTICE #chan"
    const m = parseChatMessage(line)
    expect(m).toMatchObject({ system: true, msg: "User subscribed!" })
  })
  it("ignores PING and other commands", () => {
    expect(parseChatMessage("PING :tmi.twitch.tv")).toBeNull()
    expect(parseChatMessage(":tmi.twitch.tv 001 justinfan :Welcome")).toBeNull()
  })
})

describe("readableNameColor (D-21)", () => {
  const surface: [number, number, number] = [0x0c, 0x12, 0x20]
  const rgb = (hex: string): [number, number, number] => {
    const n = parseInt(hex.slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }
  it("lightens a dark colour until it reads at least 4.5:1 on the chat surface", () => {
    for (const dark of ["#0000ff", "#1a1a1a", "#8a2be2", "#000000"]) {
      expect(contrastRatio(rgb(readableNameColor(dark, "x")), surface)).toBeGreaterThanOrEqual(4.5)
    }
  })
  it("leaves a colour that already reads alone", () => {
    expect(readableNameColor("#bef264", "x")).toBe("#bef264")
  })
  it("runs the hash fallback through the same clamp", () => {
    for (const name of ["a", "Ruta Retro", "zzzzzzzz"]) {
      expect(contrastRatio(rgb(readableNameColor(undefined, name)), surface)).toBeGreaterThanOrEqual(4.5)
    }
  })
})

describe("reconnect backoff (S-37)", () => {
  it("waits 1, 2, 5, 10, 20 s and stays at 20", () => {
    expect([1, 2, 3, 4, 5, 6, 9].map(backoffDelay)).toEqual([1000, 2000, 5000, 10_000, 20_000, 20_000, 20_000])
    expect(BACKOFF_MS).toEqual([1000, 2000, 5000, 10_000, 20_000])
  })
  it("gives up after a bounded number of attempts", () => {
    expect(MAX_ATTEMPTS).toBeGreaterThan(BACKOFF_MS.length)
  })
})
