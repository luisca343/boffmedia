import { readFileSync, existsSync, readdirSync, statSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { getGameEntry } from "../index"

const SRC = path.resolve(__dirname, "../../..")
const TOOLS_DIR = path.join(SRC, "app/(boffmedia)/(herramientas)")
const SLUGS = ["pokemon", "mhwilds", "otros", "minecraft", "hytale"]

/** Routes that are gated but have no registry entry. */
const EXTRA: { href: string; toolId: string }[] = [
  { href: "/otros/biblioteca", toolId: "misc.biblioteca" },
  { href: "/otros/myrient", toolId: "misc.myrient" },
  { href: "/otros/mewgenics/builder", toolId: "misc.mewgenics-builder" },
]

const registryRoutes = new Map<string, string>()
for (const slug of SLUGS) {
  for (const category of getGameEntry(slug)!.categories) {
    for (const tool of category.tools) {
      if (tool.toolId) registryRoutes.set(tool.toolId, tool.href)
    }
  }
}
for (const { href, toolId } of EXTRA) registryRoutes.set(toolId, href)

/** The mewgenics codex lives in a `(codex)` route group so the builder is not gated by it. */
function routeDir(toolId: string, href: string): string {
  const segments = href.split("/").filter(Boolean)
  if (toolId === "misc.mewgenics-codex") segments.push("(codex)")
  return path.join(TOOLS_DIR, ...segments)
}

const read = (file: string) => readFileSync(file, "utf8")

describe("route gate coverage", () => {
  for (const [toolId, href] of registryRoutes) {
    it(`${href} has its own layout gating ${toolId}`, () => {
      const layout = path.join(routeDir(toolId, href), "layout.tsx")
      expect(existsSync(layout), layout).toBe(true)
      const src = read(layout)
      expect(src).toContain("ToolGate")
      expect(src).toContain(`id="${toolId}"`)
    })
  }

  it("the mewgenics codex page moved into its group", () => {
    expect(existsSync(path.join(TOOLS_DIR, "otros/mewgenics/(codex)/page.tsx"))).toBe(true)
    expect(existsSync(path.join(TOOLS_DIR, "otros/mewgenics/page.tsx"))).toBe(false)
  })

  it("no game-level layout and no proxy mention ToolGate", () => {
    for (const slug of SLUGS) {
      const layout = path.join(TOOLS_DIR, slug, "layout.tsx")
      if (existsSync(layout)) expect(read(layout), layout).not.toContain("ToolGate")
    }
    const proxy = path.join(SRC, "proxy.ts")
    if (existsSync(proxy)) expect(read(proxy)).not.toContain("ToolGate")
  })
})

function pageFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name)
    if (statSync(full).isDirectory()) return pageFiles(full)
    return name === "page.tsx" ? [full] : []
  })
}

describe("gated page metadata", () => {
  /** Directories holding a ToolGate layout; a page is gated when it sits at or under one. */
  const gatedDirs = [...registryRoutes].map(([toolId, href]) => routeDir(toolId, href))
  const gatedPages = pageFiles(TOOLS_DIR).filter((file) =>
    gatedDirs.some((dir) => file.startsWith(dir + path.sep)),
  )
  const withMetadata = gatedPages.filter((file) => /generateMetadata|export const metadata/.test(read(file)))

  it("finds gated pages that export metadata", () => {
    expect(withMetadata.length).toBeGreaterThan(30)
  })

  for (const file of withMetadata) {
    it(`${path.relative(TOOLS_DIR, file)} wraps its metadata in gatedMetadata`, () => {
      const src = read(file)
      expect(src).not.toMatch(/export const metadata/)
      expect(src).toContain("gatedMetadata(")
    })
  }
})

describe("legacy /battlesim redirects", () => {
  const gatedHrefs = [...registryRoutes.values()]
  const targets = pageFiles(path.join(SRC, "app/battlesim")).flatMap((file) =>
    [...read(file).matchAll(/redirect\(\s*[`'"](\/[a-z0-9/-]+)/gi)].map((m) => ({ file, target: m[1] })),
  )

  it("finds the redirects", () => {
    expect(targets.length).toBeGreaterThan(0)
  })

  for (const { file, target } of targets) {
    it(`${path.relative(SRC, file)} -> ${target} lands on a gated route`, () => {
      const ok =
        target === "/smartrotom/pokedex" ||
        gatedHrefs.some((href) => target === href || target.startsWith(`${href}/`))
      expect(ok).toBe(true)
    })
  }
})
