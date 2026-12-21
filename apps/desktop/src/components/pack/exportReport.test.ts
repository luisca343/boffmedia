import { describe, expect, it } from "vitest"
import { exportNotices } from "./exportReport"

const t = (key: string, values?: Record<string, string | number | Date>) =>
  values ? `${key} ${JSON.stringify(values)}` : key

const report = (over: Partial<Parameters<typeof exportNotices>[0]> = {}) => ({
  path: "x.mrpack",
  skipped: [],
  clientOnly: 0,
  withdrawn: [],
  ...over,
})

describe("exportNotices", () => {
  it("says exported when nothing is missing", () => {
    expect(exportNotices(report(), t)).toEqual([{ tone: "ok", message: "exportSuccess" }])
  })

  it("names a single withdrawn file and drops the plain success line", () => {
    const notices = exportNotices(report({ withdrawn: ["mods/watermedia_binaries-3.0.0.6.jar"] }), t)
    expect(notices).toEqual([
      { tone: "warn", message: 'exportWithdrawnOne {"name":"watermedia_binaries-3.0.0.6.jar"}' },
    ])
  })

  it("counts several withdrawn files and still reports left-out ones", () => {
    const notices = exportNotices(
      report({
        withdrawn: ["mods/a.jar", "mods/b.jar"],
        skipped: [{ path: "saves/w", reason: "x" }] as never,
      }),
      t,
    )
    expect(notices.map((n) => n.tone)).toEqual(["warn", "ok"])
    expect(notices[0].message).toContain('"count":2')
    expect(notices[1].message).toContain("exportSkipped")
  })
})
