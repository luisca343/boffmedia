import { readdirSync, readFileSync, existsSync } from "node:fs"
import { join, resolve } from "node:path"
import { describe, expect, it } from "vitest"
import { TOOL_ACCESS_CATALOG } from "../catalog"

const toolsDir = resolve(__dirname, "../../../tools")

function manifestIds(): string[] {
  const ids: string[] = []
  for (const dir of readdirSync(toolsDir, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue
    const file = join(toolsDir, dir.name, "src", "tools.ts")
    if (!existsSync(file)) continue
    const src = readFileSync(file, "utf8")
    for (const m of src.matchAll(/id:\s*["']([a-z]+\.[a-z0-9-]+)["']/g)) ids.push(m[1])
  }
  return ids
}

describe("catalog vs tool manifests", () => {
  const roots = TOOL_ACCESS_CATALOG.filter((e) => !("parent" in e)).map((e) => e.id as string)

  it("has 28 entries and 24 roots", () => {
    expect(TOOL_ACCESS_CATALOG).toHaveLength(28)
    expect(roots).toHaveLength(24)
  })
  it("root ids equal manifest ids", () => {
    const found = [...new Set(manifestIds())].sort()
    expect(found.length).toBeGreaterThan(0)
    expect([...roots].sort()).toEqual(found)
  })
  it("children reference an existing parent and are named parent.child", () => {
    const ids = new Set<string>(TOOL_ACCESS_CATALOG.map((e) => e.id))
    for (const e of TOOL_ACCESS_CATALOG) {
      if ("parent" in e) {
        expect(ids.has(e.parent)).toBe(true)
        expect(e.id.startsWith(e.parent + ".")).toBe(true)
      }
    }
  })
})
