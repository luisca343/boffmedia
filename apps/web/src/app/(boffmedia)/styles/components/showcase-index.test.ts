import { readdirSync, readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"
import { describe, expect, it } from "vitest"
import { CHAPTERS } from "./showcase-data"
import { USAGE } from "./_usage"
import { USAGE_FUNDAMENTOS } from "./_usage/usage-fundamentos"
import { USAGE_HERRAMIENTAS } from "./_usage/usage-herramientas"
import { USAGE_MH_OTROS } from "./_usage/usage-mh-otros"
import { USAGE_PLATAFORMA } from "./_usage/usage-plataforma"
import { USAGE_POKEMON } from "./_usage/usage-pokemon"
import { USAGE_PRIMITIVAS } from "./_usage/usage-primitivas"

// The index (CHAPTERS), the rendered chapters and the usage data have to say the same thing.
// Node only: it reads the chapter sources as text and scans every `<Section …>` opening tag.
// One describe per chapter, so a chapter group can run just its own with `-t "<Chapter>"`.
// Cases are red for a chapter until its group has added `states=` and its usage entries.

const HERE = dirname(fileURLToPath(import.meta.url))
const read = (rel: string) => readFileSync(join(HERE, rel), "utf8")

type StatesValue =
  | { kind: "array"; cells: number; interactive: number }
  | { kind: "none"; none: string; see: string | null }
  | { kind: "invalid"; text: string }

interface TagInfo {
  id: string | null
  /** `states=` present (any value). */
  states: boolean
  /** Parsed `states=` value, null when absent. */
  statesValue: StatesValue | null
  /** Bare `foundation` prop only; `foundation={false}` does not count. */
  foundation: boolean
  /** JSX between this tag and its `</Section>`. */
  body: string
}

/** Reads the opening tag that starts at `start` (the `<`): stops at the first `>` at brace depth 0
 *  outside strings. Returns the depth-0 text (brace bodies collapsed to `{}`), the raw body of each
 *  top-level `name={…}` attribute, and the end index. */
function readTag(src: string, start: number): { top: string; attrs: Record<string, string>; end: number } {
  let depth = 0
  let top = ""
  const attrs: Record<string, string> = {}
  let name = ""
  let bodyStart = 0
  for (let i = start + 1; i < src.length; i++) {
    const ch = src[i]
    if (ch === "{") {
      if (depth === 0) {
        top += "{"
        name = top.match(/([\w-]+)=\{$/)?.[1] ?? ""
        bodyStart = i + 1
      }
      depth++
    } else if (ch === "}") {
      depth--
      if (depth === 0) {
        top += "}"
        if (name) attrs[name] = src.slice(bodyStart, i)
      }
    } else if (ch === '"' || ch === "'") {
      // A quote opens a string only if it closes on the same line; otherwise it is JSX text (an apostrophe).
      let j = i + 1
      while (j < src.length && src[j] !== ch && src[j] !== "\n") j++
      if (src[j] === ch) {
        if (depth === 0) top += src.slice(i, j + 1)
        i = j
      } else if (depth === 0) top += ch
    } else if (ch === "`") {
      const j = src.indexOf("`", i + 1)
      if (j !== -1) {
        if (depth === 0) top += "``"
        i = j
      }
    } else if (ch === ">" && depth === 0) {
      return { top, attrs, end: i }
    } else if (depth === 0) {
      top += ch
    }
  }
  throw new Error("unterminated tag")
}

function parseStates(raw: string): StatesValue {
  const t = raw.trim()
  if (t.startsWith("[")) {
    const cells = [...t.matchAll(/\bstate:\s*"/g)].length
    const interactive = [...t.matchAll(/\bstate:\s*"interactive"/g)].length
    return cells > 0 ? { kind: "array", cells, interactive } : { kind: "invalid", text: t.slice(0, 40) }
  }
  const none = t.match(/^\{\s*none:\s*"(solo-lectura|compuesto|maqueta|animacion)"\s*(?:,\s*see:\s*"([^"]+)"\s*)?\}$/)
  if (none) return { kind: "none", none: none[1], see: none[2] ?? null }
  return { kind: "invalid", text: t.slice(0, 40) }
}

function scanSections(src: string): TagInfo[] {
  const out: TagInfo[] = []
  const re = /<Section(?=[\s>])/g
  let m: RegExpExecArray | null
  while ((m = re.exec(src))) {
    const { top, attrs, end } = readTag(src, m.index)
    const id = top.match(/\sid="([^"]*)"/)
    const blank = top.replace(/"[^"]*"/g, '""')
    const close = src.indexOf("</Section>", end)
    out.push({
      id: id ? id[1] : null,
      states: /\sstates=\{/.test(blank),
      statesValue: "states" in attrs ? parseStates(attrs.states) : null,
      foundation: /\sfoundation(?=[\s/>]|$)/.test(blank),
      body: src.slice(end + 1, close === -1 ? undefined : close),
    })
    re.lastIndex = end
  }
  return out
}

// ── chapter -> files, derived from page.tsx ─────────────────────────────────
const PAGE = read("page.tsx")

const componentFile: Record<string, string> = {}
for (const m of PAGE.matchAll(/import \{ (\w+) \} from "\.\/_chapters\/(\w+)"/g)) componentFile[m[1]] = `_chapters/${m[2]}.tsx`

const viewsBlock = PAGE.slice(PAGE.indexOf("const CHAPTER_VIEWS"), PAGE.indexOf("\n}\n", PAGE.indexOf("const CHAPTER_VIEWS")))
const chapterComponent: Record<string, string> = {}
for (const m of viewsBlock.matchAll(/^\s*"?([^":\n]+?)"?:\s*(\w+),\s*$/gm)) chapterComponent[m[1]] = m[2]

interface Scanned {
  files: string[]
  sections: TagInfo[]
  text: string
}

function scanChapter(name: string): Scanned {
  const file = componentFile[chapterComponent[name]]
  if (!file) throw new Error(`page.tsx has no view for chapter "${name}"`)
  const text = read(file)
  // A chapter composed of section files (Primitivas) renders them in the order it uses them.
  const subs = [...text.matchAll(/import \{ (\w+) \} from "\.\/primitivas\/(\w+)"/g)]
    .map((m) => ({ component: m[1], file: `_chapters/primitivas/${m[2]}.tsx`, at: text.search(new RegExp(`<${m[1]}[\\s/>]`)) }))
    .filter((s) => s.at >= 0)
    .sort((a, b) => a.at - b.at)
  if (subs.length === 0) return { files: [file], sections: scanSections(text), text }
  const texts = subs.map((s) => read(s.file))
  return { files: subs.map((s) => s.file), sections: texts.flatMap(scanSections), text: [text, ...texts].join("\n") }
}

const ALL_IDS = new Set(CHAPTERS.flatMap((c) => c.sections.map((s) => s.id)))

// id -> parsed states value, across every chapter (a `see:` target is checked against it).
const STATES_BY_ID = new Map<string, StatesValue | null>()
for (const c of CHAPTERS) for (const s of scanChapter(c.name).sections) if (s.id) STATES_BY_ID.set(s.id, s.statesValue)

const INTERACTIVE = /<Button\b|<IconButton\b|\bonClick=|\bonChange=/

describe.each(CHAPTERS.map((c) => [c.name, c] as const))("%s", (name, chapter) => {
  const scanned = scanChapter(name)
  const kindOf = new Map(chapter.sections.map((s) => [s.id, s.kind]))

  it("renders exactly the indexed ids, in order", () => {
    expect(scanned.sections.filter((s) => s.id === null).length, `${name}: a <Section> without a literal id`).toBe(0)
    expect(scanned.sections.map((s) => s.id)).toEqual(chapter.sections.map((s) => s.id))
  })

  it("foundation sections carry `foundation` and no `states`", () => {
    const bad = scanned.sections
      .filter((s) => s.id && kindOf.get(s.id) === "foundation")
      .filter((s) => !s.foundation || s.states)
      .map((s) => s.id)
    expect(bad, `${name}: foundation sections with a missing flag or a states prop`).toEqual([])
    const stray = scanned.sections.filter((s) => s.id && kindOf.get(s.id) !== "foundation" && s.foundation).map((s) => s.id)
    expect(stray, `${name}: sections flagged foundation but not indexed as foundation`).toEqual([])
  })

  it("every other section carries `states` (an array literal with a cell, or a { none } object)", () => {
    const bad: string[] = []
    for (const s of scanned.sections) {
      if (!s.id || kindOf.get(s.id) === "foundation") continue
      if (!s.statesValue) bad.push(`${s.id}: no states=`)
      else if (s.statesValue.kind === "invalid") bad.push(`${s.id}: states is not a non-empty array literal or { none: … } (${s.statesValue.text})`)
    }
    expect(bad, `${name}: states`).toEqual([])
  })

  it("a `compuesto` section points at a section whose states is a row of cells", () => {
    const bad: string[] = []
    for (const s of scanned.sections) {
      const v = s.statesValue
      if (!s.id || !v || v.kind !== "none" || v.none !== "compuesto") continue
      if (!v.see) bad.push(`${s.id}: compuesto without see`)
      else if (!ALL_IDS.has(v.see)) bad.push(`${s.id}: see "${v.see}" is not indexed`)
      else if (STATES_BY_ID.get(v.see)?.kind !== "array") bad.push(`${s.id}: see "${v.see}" has no states row of cells`)
    }
    expect(bad, `${name}: compuesto targets`).toEqual([])
  })

  it("no `solo-lectura` section holds an interactive control", () => {
    const bad = scanned.sections
      .filter((s) => s.statesValue?.kind === "none" && s.statesValue.none === "solo-lectura" && INTERACTIVE.test(s.body))
      .map((s) => `${s.id}: <Button>, <IconButton>, onClick= or onChange= inside a solo-lectura section`)
    expect(bad, `${name}: states reasons`).toEqual([])
  })

  it("every id has a usage entry (null only for foundation)", () => {
    const bad: string[] = []
    for (const s of chapter.sections) {
      const has = Object.prototype.hasOwnProperty.call(USAGE, s.id)
      const e = USAGE[s.id]
      if (s.kind === "foundation") {
        if (!has || e !== null) bad.push(`${s.id} (expected null)`)
      } else if (!has || e === null || (e.tier !== "A" && e.tier !== "B") || typeof e.text !== "string") {
        bad.push(`${s.id} (missing, null, or no tier/text; text may be "" when the lead already says it all)`)
      }
    }
    expect(bad, `${name}: usage entries`).toEqual([])
  })

  it("no states cell uses the retired hover/focus states", () => {
    const hits = [...scanned.text.matchAll(/\bstate:\s*"(hover|focus)"/g)].map((m) => m[1])
    expect(hits, `${name}: state: "hover" or "focus" (use one "interactive" cell)`).toEqual([])
  })

  it("a states array has at most one `interactive` cell", () => {
    const bad = scanned.sections
      .filter((s) => s.statesValue?.kind === "array" && s.statesValue.interactive > 1)
      .map((s) => `${s.id}: ${(s.statesValue as { interactive: number }).interactive} interactive cells`)
    expect(bad, `${name}: interactive cells`).toEqual([])
  })

  it("every `see:` points at an indexed id", () => {
    const sees = [...scanned.text.matchAll(/\bsee:\s*"([^"]+)"/g)].map((m) => m[1])
    expect(
      sees.filter((id) => !ALL_IDS.has(id)),
      `${name}: see: values that are not in CHAPTERS`,
    ).toEqual([])
  })
})

describe("index (global)", () => {
  it("has no duplicate id in CHAPTERS", () => {
    const ids = CHAPTERS.flatMap((c) => c.sections.map((s) => s.id))
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i)
    expect(dup).toEqual([])
    expect(ids.length).toBe(166)
  })

  it("has no duplicate rendered id across chapters", () => {
    const seen = new Map<string, string>()
    const dup: string[] = []
    for (const c of CHAPTERS) {
      for (const s of scanChapter(c.name).sections) {
        if (!s.id) continue
        if (seen.has(s.id)) dup.push(`${s.id} (${seen.get(s.id)} and ${c.name})`)
        else seen.set(s.id, c.name)
      }
    }
    expect(dup).toEqual([])
  })

  it("has no usage key repeated across the six group maps", () => {
    const maps: Record<string, Record<string, unknown>> = {
      primitivas: USAGE_PRIMITIVAS,
      fundamentos: USAGE_FUNDAMENTOS,
      plataforma: USAGE_PLATAFORMA,
      herramientas: USAGE_HERRAMIENTAS,
      pokemon: USAGE_POKEMON,
      "mh-otros": USAGE_MH_OTROS,
    }
    const owner = new Map<string, string>()
    const dup: string[] = []
    for (const [group, map] of Object.entries(maps)) {
      for (const key of Object.keys(map)) {
        if (owner.has(key)) dup.push(`${key} (${owner.get(key)} and ${group})`)
        else owner.set(key, group)
      }
    }
    expect(dup).toEqual([])
    expect(Object.keys(USAGE).length, "the merged USAGE lost or gained a key").toBe(owner.size)
  })

  it("usage files carry only the `text` shape (no use / avoid / instead keys)", () => {
    const dir = join(HERE, "_usage")
    const bad: string[] = []
    for (const f of readdirSync(dir).filter((x) => /^usage-.+\.ts$/.test(x))) {
      const src = readFileSync(join(dir, f), "utf8")
      for (const m of src.matchAll(/[{,\s](use|avoid|instead):\s*["`']/g)) bad.push(`${f}: ${m[1]}:`)
      const entries = [...src.matchAll(/tier:\s*"[AB]"/g)].length
      const texts = [...src.matchAll(/\btext:\s*["`']/g)].length
      if (entries !== texts) bad.push(`${f}: ${entries} entries but ${texts} text: keys`)
    }
    expect(bad).toEqual([])
  })

  it("has no usage key outside CHAPTERS", () => {
    expect(Object.keys(USAGE).filter((k) => !ALL_IDS.has(k))).toEqual([])
  })

  it("keeps every chapter wired in page.tsx", () => {
    expect(CHAPTERS.map((c) => c.name).filter((n) => !chapterComponent[n])).toEqual([])
  })

  it("page.tsx has no <a without href", () => {
    const bad: number[] = []
    const re = /<a(?=[\s>])/g
    let m: RegExpExecArray | null
    while ((m = re.exec(PAGE))) {
      const { top, end } = readTag(PAGE, m.index)
      if (!/\shref=/.test(top)) bad.push(PAGE.slice(0, m.index).split("\n").length)
      re.lastIndex = end
    }
    expect(bad, "line numbers of <a tags with no href").toEqual([])
  })
})
