import { readFileSync, readdirSync } from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"
import { WEB_MANIFESTS } from "../../tool-catalog"

// Layout contract (docs/boffmedia-desktop-app-plan.md, "layout contract"; check-tool-chassis rule 4).
// A tool package does no viewport math: it never reads the web-only `--nav-h`, it reads `--tool-vh` /
// `--tool-sticky-top`, and its manifest declares `layout: "document" | "viewport"`. Node-only: plain `fs` scan.

const REPO = path.resolve(__dirname, "../../../../../..")
const TOOLS = path.join(REPO, "packages/tools")
const SCANNED = /\.(?:tsx?|css)$/
const SKIP_DIRS = new Set(["node_modules", "dist", ".next"])

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(path.join(dir, e.name))
    return SCANNED.test(e.name) && !e.name.endsWith(".d.ts") ? [path.join(dir, e.name)] : []
  })
}

/** Blank every comment but keep the line numbers: the sources quote `--nav-h` in prose to explain the rule. */
function stripComments(src: string): string {
  return src
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .split("\n")
    .map((l) => l.replace(/\/\/.*$/, ""))
    .join("\n")
}

const packages = readdirSync(TOOLS, { withFileTypes: true })
  .filter((e) => e.isDirectory() && !SKIP_DIRS.has(e.name))
  .map((e) => e.name)
  .filter((name) => {
    try {
      return readdirSync(path.join(TOOLS, name, "src")).length > 0
    } catch {
      return false
    }
  })

const files = packages.flatMap((name) => walk(path.join(TOOLS, name, "src")))
const rel = (f: string) => path.relative(REPO, f).split(path.sep).join("/")

/** Lines (`path:line  text`) of the comment-free sources that match `re`. */
function hits(re: RegExp): string[] {
  return files.flatMap((f) =>
    stripComments(readFileSync(f, "utf8"))
      .split("\n")
      .flatMap((text, i) => (re.test(text) ? [`${rel(f)}:${i + 1}  ${text.trim().slice(0, 120)}`] : [])),
  )
}

// Modal and lightbox bounds in vh (92vh dialogs, 70vh images) are accepted by the design (dc19); only a
// `100vh` box, which is page-height math, is banned. Known exceptions go here, each with its reason.
const KNOWN_100VH: Record<string, string> = {}

describe("tool layout contract", () => {
  it("scans every tool package source", () => {
    expect(packages).toEqual(expect.arrayContaining(["battlesim", "hytale", "mewgenics", "mhwilds", "minecraft", "misc", "pokemon"]))
    expect(files.length).toBeGreaterThan(200)
  })

  it("no file under packages/tools/*/src reads --nav-h outside comments", () => {
    expect(hits(/--nav-h\b/)).toEqual([])
  })

  it("no package does 100vh page math (h-screen, min-h-screen, 100vh)", () => {
    const found = hits(/(?<![\w-])100vh\b|\b(?:min-|max-)?h-screen\b/).filter((h) => !(h.split(":")[0] in KNOWN_100VH))
    expect(found).toEqual([])
  })

  it("every web manifest declares layout: document | viewport", () => {
    expect(WEB_MANIFESTS.length).toBeGreaterThan(0)
    for (const m of WEB_MANIFESTS) {
      expect(["document", "viewport"], `${m.id} has no layout`).toContain(m.layout)
    }
  })

  it("every manifest in the package sources declares a layout (one per id)", () => {
    for (const name of packages) {
      const file = path.join(TOOLS, name, "src/tools.ts")
      let src: string
      try {
        src = stripComments(readFileSync(file, "utf8"))
      } catch {
        continue
      }
      // A manifest id is `id: "pkg.tool"` at the start of a line or after `{`; `dataPack: { id: ... }` is not one.
      const ids = [...src.matchAll(/(?:^|[{,])\s*id:\s*["'][a-z]+\.[\w.-]+["']/gm)].length
      const layouts = [...src.matchAll(/\blayout:\s*(?:["'](?:document|viewport)["']|[A-Z_]+)/g)].length
      expect(layouts, `${rel(file)}: ${ids} manifest ids but ${layouts} layout fields`).toBe(ids)
    }
  })
})
