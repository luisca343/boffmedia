import { describe, expect, it } from "vitest"
import type { PlayerProfileView } from "../../runtime"
import { groupChanges, summarize } from "./profileSummary"

const knob = (group: string) => ({ group, min: 1, max: 9, step: 1, labels: [], now: "1", presets: {} })
const view: PlayerProfileView = {
  revision: "r",
  current: {},
  options: {},
  undo: null,
  recommendation: null,
  tuning: { "t-fps": knob("rendimiento"), "t-lights": knob("ambiente") },
}

describe("profile summaries", () => {
  it("leads with the values that identify a profile and counts the rest", () => {
    const choices = { voz: "directa", camara: "natural", sonido: "basico", rendimiento: "calidad", ambiente: "ligero" }
    expect(summarize(choices, view)).toEqual({ shown: ["rendimiento", "ambiente", "sonido"], rest: 2 })
  })
  it("counts a profile made only of fine controls", () => {
    expect(summarize({ "t-fps": "8" }, view)).toEqual({ shown: [], rest: 1 })
  })
  it("groups fine controls under their category, even when only they changed", () => {
    expect(groupChanges({ rendimiento: "calidad", "t-fps": "8", "t-lights": "4", memoria: "12" }, view)).toEqual([
      { key: "rendimiento", changed: true, fine: ["t-fps"] },
      { key: "ambiente", changed: false, fine: ["t-lights"] },
      { key: "memoria", changed: true, fine: [] },
    ])
  })
})
