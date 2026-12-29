import { describe, expect, it } from "vitest"
import {
  automatic,
  baseline,
  levelChoices,
  merge,
  pendingChoices,
  propose,
  type Device,
} from "./deviceModel"
import { parseProfile, shared } from "./profileModel"
import { adapt, available, emptyLibrary, readLibrary, saveEntry, colors, icons } from "./profileLibrary"
import type { PlayerProfileView } from "../../runtime"
import { profilesEs, profilesEn } from "../../i18n/playerProfiles"

const gpu = { name: "GPU", vendor: "AMD", vram: 12288, shared: 16000, kind: "dedicated" as const }
const machine: Device = {
  system: "x64",
  threads: 16,
  cores: 8,
  ram: 32768,
  available: 16384,
  gpus: [gpu],
  width: 1920,
  height: 1080,
  hz: 144,
  pack: {
    mods: 154,
    mc: "1.21.1",
    heap: 12288,
    author: 8192,
    suggested: 8192,
    source: "override",
    java: { managed: true },
  },
}
const view: PlayerProfileView = {
  revision: "1",
  options: { video: ["equilibrado", "rendimiento", "calidad"], camara: ["natural", "accesible"] },
  current: { video: "equilibrado", camara: "accesible" },
  undo: null,
  recommendation: null,
  tuning: {
    "t-fps": {
      now: "90",
      labels: [],
      group: "video",
      min: 30,
      max: 250,
      step: 10,
      presets: { equilibrado: "90", calidad: "120", rendimiento: "60" },
    },
  },
}
describe("Device recommendations", () => {
  it("only follows competitive creator guidance if the hardware permits it", () => {
    const pack = { ...machine.pack!, requirements: { preset: "competitive" } }
    expect(propose({ ...machine, pack }, "balanced").competitive).toBe(true)
    expect(propose({ ...machine, pack, ram: 4096 }, "balanced").competitive).toBe(false)
    expect(propose({ ...machine, available: 9200 }, "balanced").reasons).toContain("pressure")
  })
  it.each([
    [{ ram: 4096 }, "minimal", "lowRam"],
    [{ gpus: [] }, "light", "noGpu"],
    [{ gpus: [{ ...gpu, vram: 128, shared: 32000, kind: "integrated" }] }, "light", "integrated"],
    [{ gpus: [gpu, gpu] }, "balanced", "hybrid"],
    [{ threads: 4 }, "light", "fewThreads"],
    [{ available: 2000 }, "light", "pressure"],
    [{ width: 3840, height: 2160 }, "balanced", "largeDisplay"],
    [{ free: 512 }, "light", "lowDisk"],
    [{ disk: "HDD" }, "balanced", "slowDisk"],
    [{ pack: { ...machine.pack!, requirements: { minRamMib: 65536 } } }, "minimal", "lowRam"],
    [{ pack: { ...machine.pack!, requirements: { preset: "light" } } }, "light", "authorLevel"],
    [{ hz: 60 }, "quality", "displayLimit"],
  ] as const)("limits %j", (over, level, key) => {
    const plan = propose({ ...machine, ...over } as Device, "balanced")
    expect(plan.level).toBe(level)
    expect(plan.reasons).toContain(key)
    for (const k of plan.reasons)
      for (const lang of [profilesEs, profilesEn]) expect(lang).toHaveProperty(k)
  })
  it("keeps camera and runtime independent", () => {
    expect(propose(machine, "detail").level).toBe("ultra")
    expect(propose(machine, "smooth").level).toBe("light")
    const proposal = automatic(view, { ...machine, hz: 60 }, "balanced")
    expect(proposal.values).toEqual({ video: "calidad", "t-fps": "60" })
    expect(merge(view, baseline(view), proposal.values, ["video"])).toEqual(baseline(view))
    expect(merge(view, baseline(view), levelChoices(view, "minimal")).camara).toBe("accesible")
  })
  it("replays slider exceptions even when equal to the old value", () => {
    const draft = merge(view, baseline(view), { video: "calidad", "t-fps": "90" })
    expect(pendingChoices(view, draft)).toEqual({ video: "calidad", "t-fps": "90" })
    const bundle = shared({ ...draft, memoria: "8", java: "zgc" }, view)
    expect(bundle.version).toBe(2)
    expect(parseProfile(JSON.stringify(bundle), view).choices).toEqual(draft)
    expect(shared(baseline(view), view).version).toBe(1)
    for (const v of ["09", "-1", "260", "31", "1e2", "1000", "60\nx"])
      expect(() =>
        parseProfile(JSON.stringify({ version: 2, choices: { "t-fps": v, video: "calidad" } }), view),
      ).toThrow()
  })
  it("moves profiles between compatible packs and preserves their scope", () => {
    const entry = {
      id: "1",
      name: "One",
      note: "",
      color: colors[0]!,
      icon: icons[0]!,
      scope: "*",
      primary: true,
      trash: false,
      favorite: true,
      choices: { rendimiento: "calidad" },
    }
    let book = saveEntry(emptyLibrary(), entry)
    book = saveEntry(book, { ...entry, id: "2", scope: "local-demo" })
    expect(available(book, "local-demo")[0]?.id).toBe("2")
    expect(available(book, "local-other")).toEqual([entry])
    expect(adapt(entry.choices, view).choices).toEqual({ video: "calidad" })
    book = saveEntry(book, { ...entry, id: "2", scope: "local-demo", trash: true })
    expect(available(book, "local-demo")).toEqual([entry])
    expect(readLibrary(JSON.stringify(book))).toEqual(book)
    expect(() => readLibrary('{"version":2}')).toThrow()
    expect(() =>
      readLibrary(JSON.stringify(saveEntry(book, { ...entry, choices: { java: "zgc" } }))),
    ).toThrow()
  })
})
