import { describe, expect, it } from "vitest"
import { mrz } from "./mrz"

const profile = {
  username: "Hiñoki Ürsula",
  region: "Fukitsu",
  trainerId: "TRS-7741-K",
  memberSince: "2024-12-18T10:00:00.000Z",
  createdAt: "2024-12-18T10:00:00.000Z",
}

describe("mrz", () => {
  it("is two lines of exactly 44 characters", () => {
    const [a, b] = mrz(profile, 62, 11)
    expect(a).toHaveLength(44)
    expect(b).toHaveLength(44)
  })

  it("strips accents and turns everything but letters into chevrons in the name", () => {
    const [a] = mrz(profile, 62, 11)
    expect(a.startsWith("P<TRSFUK" + "HINOKI<URSULA")).toBe(true)
    expect(a).not.toMatch(/[^A-Z<]/)
  })

  it("pads with chevrons", () => {
    const [a, b] = mrz(profile, 62, 11)
    expect(a.endsWith("<<<<<<")).toBe(true)
    expect(b.endsWith("<<<<<")).toBe(true)
  })

  it("carries the medal count as MED<nn> and the completion as COMP<nnn>", () => {
    const [, b] = mrz(profile, 62, 11)
    expect(b).toContain("MED11")
    expect(b).toContain("COMP062")
    expect(b).not.toContain("RANK")
  })

  it("zero-pads the medals and clamps the completion", () => {
    expect(mrz(profile, 5, 3)[1]).toContain("MED03<<<COMP005")
    expect(mrz(profile, 130, 3)[1]).toContain("COMP100")
    expect(mrz(profile, -4, -2)[1]).toContain("MED00<<<COMP000")
  })

  it("starts line 2 with the trainer id (hyphens as chevrons), region and arrival year", () => {
    const [, b] = mrz(profile, 62, 11)
    expect(b.startsWith("TRS<7741<K<FUK2024M")).toBe(true)
  })
})
