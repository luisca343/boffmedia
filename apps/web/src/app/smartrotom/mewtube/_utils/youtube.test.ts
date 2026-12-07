import { describe, expect, it } from "vitest"
import { durationSeconds, formatCount, formatDuration, videoIdFromThumb } from "./youtube"
import { parseChapters } from "./chapters"
import { regionOf } from "./region"
import { nextQuotaReset } from "./quota"

describe("formatCount", () => {
  it("formats millions with a comma decimal", () => {
    expect(formatCount(1_200_000)).toBe("1,2 M")
  })
  it("formats thousands as rounded K", () => {
    expect(formatCount(248_000)).toBe("248 K")
    expect(formatCount("542000")).toBe("542 K")
  })
  it("passes small numbers through es-ES", () => {
    expect(formatCount(812)).toBe("812")
  })
  it("returns empty for junk", () => {
    expect(formatCount(undefined)).toBe("")
    expect(formatCount("abc")).toBe("")
  })
})

describe("formatDuration (ISO8601)", () => {
  it("formats hours", () => {
    expect(formatDuration("PT1H2M30S")).toBe("1:02:30")
  })
  it("formats minutes:seconds", () => {
    expect(formatDuration("PT27M14S")).toBe("27:14")
    expect(formatDuration("PT8M21S")).toBe("8:21")
  })
  it("pads seconds", () => {
    expect(formatDuration("PT5M3S")).toBe("5:03")
  })
  it("returns undefined for missing", () => {
    expect(formatDuration(undefined)).toBeUndefined()
  })
})

describe("parseChapters", () => {
  it("extracts timestamped lines", () => {
    const out = parseChapters("Intro\n0:00 Inicio\n2:14 Segunda parte\n1:02:03 Final")
    expect(out).toHaveLength(3)
    expect(out[0]).toMatchObject({ seconds: 0, label: "Inicio" })
    expect(out[1].seconds).toBe(134)
    expect(out[2].seconds).toBe(3723)
  })
  it("hides (returns []) with fewer than two markers", () => {
    expect(parseChapters("0:00 Solo una")).toEqual([])
    expect(parseChapters("sin marcas de tiempo")).toEqual([])
    expect(parseChapters(undefined)).toEqual([])
  })
})

describe("durationSeconds", () => {
  it("adds hours, minutes and seconds", () => {
    expect(durationSeconds("PT1H2M30S")).toBe(3750)
    expect(durationSeconds("PT45S")).toBe(45)
  })
  it("is undefined for a live or missing value", () => {
    expect(durationSeconds("P0D")).toBeUndefined()
    expect(durationSeconds(undefined)).toBeUndefined()
  })
})

describe("videoIdFromThumb", () => {
  it("reads the video id out of a thumbnail url", () => {
    expect(videoIdFromThumb("https://i.ytimg.com/vi/abcDEF12345/hqdefault.jpg")).toBe("abcDEF12345")
    expect(videoIdFromThumb("https://example.com/x.jpg")).toBeUndefined()
  })
})

describe("regionOf", () => {
  it("derives the region from the locale", () => {
    expect(regionOf("es")).toBe("ES")
    expect(regionOf("en")).toBe("US")
  })
})

describe("nextQuotaReset", () => {
  it("lands on a Los Angeles midnight, less than a day ahead", () => {
    const now = new Date("2026-12-07T20:15:00Z")
    const reset = nextQuotaReset(now)
    expect(reset.getTime()).toBeGreaterThan(now.getTime())
    expect(reset.getTime() - now.getTime()).toBeLessThanOrEqual(24 * 3600 * 1000)
    const hour = new Intl.DateTimeFormat("en", { timeZone: "America/Los_Angeles", hour: "numeric", hourCycle: "h23" }).format(reset)
    expect(Number(hour)).toBe(0)
  })
})
