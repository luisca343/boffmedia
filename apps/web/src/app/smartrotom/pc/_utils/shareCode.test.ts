import { describe, expect, it } from "vitest"
import { MAX_CODE_LENGTH, decodeShare, encodeShare, type SharedBox } from "./shareCode"

const b64 = (obj: unknown) => `SRPC1.${btoa(JSON.stringify(obj))}`
const valid = { v: 1, n: "Caja 1", t: "ocean", p: [[25, 50, 0]] }

describe("shareCode", () => {
  it("round-trips a box, including a non-latin name", () => {
    const box: SharedBox = {
      name: "Equipo ñandú ✨",
      theme: "sakura",
      mons: [
        { dex: 25, level: 50, shiny: false },
        { dex: 6, level: 100, shiny: true },
      ],
    }
    const out = decodeShare(encodeShare(box))
    expect(out).toEqual({ ok: true, box })
  })

  it("accepts an empty box and exactly 30 slots", () => {
    expect(decodeShare(b64({ ...valid, p: [] })).ok).toBe(true)
    expect(decodeShare(b64({ ...valid, p: Array(30).fill([1, 1, 0]) })).ok).toBe(true)
  })

  it("rejects empty input, a bad prefix and an over-long code", () => {
    expect(decodeShare("  ")).toEqual({ ok: false, error: "empty" })
    expect(decodeShare("SRPC2.abcd")).toEqual({ ok: false, error: "prefix" })
    expect(decodeShare(`SRPC1.${"A".repeat(MAX_CODE_LENGTH)}`)).toEqual({ ok: false, error: "tooLong" })
  })

  it("rejects bad base64 and bad UTF-8", () => {
    expect(decodeShare("SRPC1.!!!not base64")).toEqual({ ok: false, error: "base64" })
    expect(decodeShare("SRPC1.")).toEqual({ ok: false, error: "base64" })
    // 0xFF 0xFE is not valid UTF-8.
    expect(decodeShare(`SRPC1.${btoa("\xff\xfe")}`)).toEqual({ ok: false, error: "base64" })
  })

  it("rejects a truncated code", () => {
    const code = encodeShare({ name: "x", theme: "classic", mons: [{ dex: 25, level: 5, shiny: false }] })
    for (const cut of [code.length - 1, code.length - 5, 9]) {
      expect(decodeShare(code.slice(0, cut)).ok).toBe(false)
    }
  })

  it("rejects JSON that is not the expected shape", () => {
    const bad: unknown[] = [
      "text",
      [],
      null,
      { ...valid, v: 2 },
      { ...valid, n: 5 },
      { ...valid, n: "x".repeat(41) },
      { ...valid, t: 3 },
      { ...valid, p: "no" },
      { ...valid, p: Array(31).fill([1, 1, 0]) },
      { ...valid, p: [[25, 50]] },
      { ...valid, p: [["25", 50, 0]] },
      { ...valid, p: [[25.5, 50, 0]] },
      { ...valid, p: [[0, 50, 0]] },
      { ...valid, p: [[25, 101, 0]] },
      { ...valid, p: [[25, 50, 2]] },
      { ...valid, p: [[25, 50, true]] },
    ]
    for (const o of bad) expect(decodeShare(b64(o)), JSON.stringify(o)).toEqual({ ok: false, error: "shape" })
    expect(decodeShare(`SRPC1.${btoa("{nope")}`)).toEqual({ ok: false, error: "shape" })
  })

  it("falls back to the default theme for an unknown theme", () => {
    const out = decodeShare(b64({ ...valid, t: "<script>" }))
    expect(out.ok && out.box.theme).toBe("classic")
  })
})
