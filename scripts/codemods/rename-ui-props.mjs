#!/usr/bin/env node
// Codemod engine: renames JSX props / literal values on @boffmedia/ui components using a per-phase map.
// Edits are text-range splices computed from the TypeScript AST, so everything else stays byte-identical.
// Usage: node scripts/codemods/rename-ui-props.mjs --map p1 [--root <dir>]... [--dry]
// Map-level keys: components, kits, uiAliases (extra import paths treated like @boffmedia/ui), skip (extra
// skipped paths). Per-component keys beyond attrs/values/liveFromTone/objectKeys (all opt-in, see README):
// rename, boolToEnum, addIfMissing, valuesDeep, reportRename.
import fs from "node:fs"
import path from "node:path"
import { createRequire } from "node:module"
import { fileURLToPath, pathToFileURL } from "node:url"

const require = createRequire(import.meta.url)
const ts = require("typescript")

const HERE = path.dirname(fileURLToPath(import.meta.url))
const REPO = path.resolve(HERE, "..", "..")
const DEFAULT_ROOTS = ["apps/web/src", "apps/desktop/src", "packages/tools", "packages/ui/src"]
const SKIP_DIR_NAMES = new Set(["node_modules", "dist", ".next", ".git"])
const SKIP_PATHS = [
  "packages/shared/src",
  "apps/web/src/components/smartrotom/ui",
  "apps/web/src/components/ui/primitives",
]

const norm = (p) => p.replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase()
const rel = (p) => path.relative(REPO, p).replace(/\\/g, "/")
const isSkipped = (abs) => {
  const n = norm(abs)
  return SKIP_PATHS.some((s) => {
    const k = norm(path.join(REPO, s))
    return n === k || n.startsWith(k + "/")
  })
}

function parseArgs(argv) {
  const o = { map: null, roots: [], dry: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--dry") o.dry = true
    else if (a === "--map") o.map = argv[++i]
    else if (a === "--root") o.roots.push(argv[++i])
    else if (a.startsWith("--map=")) o.map = a.slice(6)
    else if (a.startsWith("--root=")) o.roots.push(a.slice(7))
    else {
      console.error(`unknown argument: ${a}`)
      process.exit(2)
    }
  }
  if (!o.map) {
    console.error("missing --map <name|path> (e.g. --map p1)")
    process.exit(2)
  }
  return o
}

async function loadMap(name) {
  const candidates = [path.resolve(name)]
  for (const m of [`${name}.mjs`, `${name}-primitives.mjs`]) candidates.push(path.join(HERE, "maps", m))
  const files = fs.readdirSync(path.join(HERE, "maps"))
  for (const f of files) if (f.startsWith(name + "-")) candidates.push(path.join(HERE, "maps", f))
  const file = candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile())
  if (!file) throw new Error(`map not found: ${name}`)
  const mod = await import(pathToFileURL(file).href)
  const components = mod.components ?? {}
  return {
    components,
    kits: mod.kits ?? [],
    uiAliases: mod.uiAliases ?? [],
    uiAliasFiles: mod.uiAliasFiles ?? [],
    skip: mod.skip ?? [],
    // maps that rename components / report removed names must also see files without JSX (type refs, hooks)
    scanAll: Object.values(components).some((c) => c.rename || c.reportRename),
  }
}

// ---- kit exports -----------------------------------------------------------
function capitalisedExports(abs) {
  const text = fs.readFileSync(abs, "utf8")
  const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const names = new Set()
  const cap = (n) => /^[A-Z]/.test(n)
  for (const st of sf.statements) {
    const exported = ts.canHaveModifiers(st) && ts.getModifiers(st)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    if (exported && (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st)) && st.name && cap(st.name.text)) names.add(st.name.text)
    if (exported && ts.isVariableStatement(st))
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name) && cap(d.name.text)) names.add(d.name.text)
    if (ts.isExportDeclaration(st) && !st.moduleSpecifier && st.exportClause && ts.isNamedExports(st.exportClause))
      for (const e of st.exportClause.elements) if (cap(e.name.text)) names.add(e.name.text)
  }
  return [...names]
}

function buildKitIndex(kits) {
  const byFile = new Map() // normalised path without extension -> { names: Map(name -> spec) }
  const byName = new Map() // exported name -> spec (for imports through @boffmedia/ui barrels)
  const missing = []
  for (const k of kits) {
    const abs = path.join(REPO, k.file)
    if (!fs.existsSync(abs)) {
      missing.push(k.file)
      continue
    }
    const spec = { attrs: k.attrs ?? {}, values: k.values ?? {} }
    const names = new Map()
    for (const n of capitalisedExports(abs)) {
      names.set(n, spec)
      if (!byName.has(n)) byName.set(n, spec)
    }
    byFile.set(norm(abs).replace(/\.(tsx?|jsx?)$/, ""), { abs: norm(abs), names })
  }
  return { byFile, byName, missing }
}

// ---- engine ---------------------------------------------------------------
const stripParens = (e) => {
  while (e && ts.isParenthesizedExpression(e)) e = e.expression
  return e
}
const isStr = (e) => e && (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e))

function resolveSpecifier(spec, fileAbs) {
  if (spec.startsWith(".")) return path.resolve(path.dirname(fileAbs), spec)
  if (spec.startsWith("@/")) return path.join(REPO, "apps/web/src", spec.slice(2))
  return null
}

// ---- workspace packages ------------------------------------------------------
// `@boffmedia/tools-*` style specifiers: package name + `exports` / `main` / `types` read from every
// package.json under packages/** (once, cached; no hardcoded list). A named import is followed through
// re-exports (`export { X } from`, `export * from`) so a map entry's source file is matched even when the
// call site imports it by package name.
let workspaceIndex = null
function loadWorkspaces() {
  if (workspaceIndex) return workspaceIndex
  workspaceIndex = new Map() // package name -> { dir, exports, main }
  const walk = (dir, depth) => {
    let entries
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    if (entries.some((e) => e.isFile() && e.name === "package.json")) {
      try {
        const j = JSON.parse(fs.readFileSync(path.join(dir, "package.json"), "utf8"))
        if (j.name) workspaceIndex.set(j.name, { dir, exports: j.exports, main: j.source ?? j.types ?? j.main })
      } catch {}
    }
    if (depth >= 4) return
    for (const e of entries) if (e.isDirectory() && !SKIP_DIR_NAMES.has(e.name) && e.name !== "shared") walk(path.join(dir, e.name), depth + 1)
  }
  walk(path.join(REPO, "packages"), 0)
  return workspaceIndex
}

const SRC_EXT = /\.(tsx?|jsx?|mjs)$/
function probeFile(base) {
  for (const c of [base, base + ".ts", base + ".tsx", base + ".mts", path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (SRC_EXT.test(c) && fs.existsSync(c) && fs.statSync(c).isFile()) return c
  }
  return null
}
const exportTarget = (t) => {
  if (typeof t === "string") return t
  if (t && typeof t === "object") for (const k of ["types", "import", "default", "require"]) {
    const r = exportTarget(t[k])
    if (r) return r
  }
  return null
}

/** Source file a workspace specifier points at (`@boffmedia/tools-x`, `@boffmedia/tools-x/ui/mh-kit`), or null. */
function resolveWorkspaceEntry(spec) {
  if (!spec.startsWith("@")) return null
  const parts = spec.split("/")
  const name = parts.slice(0, 2).join("/")
  const pkg = loadWorkspaces().get(name)
  if (!pkg) return null
  const sub = parts.length > 2 ? "./" + parts.slice(2).join("/") : "."
  let target = null
  const ex = pkg.exports
  if (ex && typeof ex === "object" && !Array.isArray(ex) && Object.keys(ex).some((k) => k.startsWith("."))) {
    if (ex[sub] !== undefined) target = exportTarget(ex[sub])
    else
      for (const [k, v] of Object.entries(ex)) {
        const star = k.indexOf("*")
        if (star < 0) continue
        const pre = k.slice(0, star)
        const post = k.slice(star + 1)
        if (sub.startsWith(pre) && sub.endsWith(post) && sub.length >= pre.length + post.length) {
          const t = exportTarget(v)
          if (t) target = t.replace("*", sub.slice(pre.length, sub.length - post.length))
          break
        }
      }
  } else if (sub === "." && typeof ex === "string") target = ex
  if (!target && sub === ".") target = pkg.main ?? "./src/index.ts"
  return target ? probeFile(path.resolve(pkg.dir, target)) : null
}

const fileKey = (abs) => norm(abs).replace(SRC_EXT, "")

/** Keys of the files on the re-export chain that leads `name` from `file` to its definition, or null. */
function followExport(file, name, seen = new Set()) {
  const id = file + "|" + name
  if (seen.has(id)) return null
  seen.add(id)
  let sf
  try {
    sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  } catch {
    return null
  }
  const here = fileKey(file)
  const through = (spec, as) => {
    if (!spec.startsWith(".")) return null
    const target = probeFile(path.resolve(path.dirname(file), spec))
    const chain = target ? followExport(target, as, seen) : null
    return chain ? [here, ...chain] : null
  }
  const stars = []
  for (const st of sf.statements) {
    if (!ts.isExportDeclaration(st)) continue
    const spec = st.moduleSpecifier && ts.isStringLiteral(st.moduleSpecifier) ? st.moduleSpecifier.text : null
    if (!st.exportClause) {
      if (spec) stars.push(spec)
    } else if (ts.isNamedExports(st.exportClause)) {
      for (const e of st.exportClause.elements) {
        if (e.name.text !== name) continue
        if (spec) {
          const r = through(spec, (e.propertyName ?? e.name).text)
          if (r) return r
        } else if (e.propertyName) {
          return [here]
        } else return [here]
      }
    } else if (ts.isNamespaceExport(st.exportClause) && spec && st.exportClause.name.text === name) return [here]
  }
  if (capitalisedExports(file).includes(name) || new RegExp("export\s+(?:default\s+)?(?:declare\s+)?(?:const|let|function|class|interface|type|enum)\s+" + name + "\b").test(sf.text)) return [here]
  for (const spec of stars) {
    const r = through(spec, name)
    if (r) return r
  }
  return null
}

function processFile(abs, text, map, kitIndex) {
  const aliasFiles = (map.uiAliasFiles ?? []).map((f) => norm(path.join(REPO, f)))
  const isUiModule = (s) => {
    if (s === "@boffmedia/ui" || s.startsWith("@boffmedia/ui/") || (map.uiAliases ?? []).includes(s)) return true
    const r = aliasFiles.length ? resolveSpecifier(s, abs) : null
    if (!r) return false
    const k = norm(r).replace(/\/index$/, "")
    return aliasFiles.includes(k)
  }
  const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, abs.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const fileNorm = norm(abs)
  const inUiSrc = fileNorm.startsWith(norm(path.join(REPO, "packages/ui/src")) + "/")
  const inPrimitives = fileNorm.startsWith(norm(path.join(REPO, "packages/ui/src/primitives")) + "/")

  const bindings = new Map() // local tag name -> spec
  const importedOf = new Map() // local tag name -> name it is exported under
  const importRecs = [] // import specifiers whose component has `rename`
  const namespaces = new Map() // local namespace name -> true (ui namespace import)
  const ownKit = kitIndex.byFile.get(fileNorm.replace(/\.(tsx?|jsx?)$/, ""))
  if (ownKit)
    for (const [n, spec] of ownKit.names) {
      bindings.set(n, spec)
      importedOf.set(n, n)
    }

  for (const st of sf.statements) {
    if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier) || !st.importClause) continue
    if (st.importClause.isTypeOnly) continue
    const spec = st.moduleSpecifier.text
    const nb = st.importClause.namedBindings
    let lookup = null
    if (isUiModule(spec)) {
      lookup = (n) => map.components[n] ?? kitIndex.byName.get(n)
      if (nb && ts.isNamespaceImport(nb)) namespaces.set(nb.name.text, lookup)
    } else if (inUiSrc && spec.startsWith(".") && (spec.includes("primitives") || inPrimitives || /^((\.\.?\/)+index|(\.\.?\/)+|\.\.?)$/.test(spec))) {
      lookup = (n) => map.components[n]
      if (nb && ts.isNamespaceImport(nb)) namespaces.set(nb.name.text, lookup)
    }
    const resolved = resolveSpecifier(spec, abs)
    if (resolved) {
      const key = norm(resolved)
      const kit = kitIndex.byFile.get(key) ?? kitIndex.byFile.get(key.replace(/\/index$/, ""))
      if (kit) {
        const prev = lookup
        lookup = (n) => kit.names.get(n) ?? (prev ? prev(n) : undefined)
        if (nb && ts.isNamespaceImport(nb)) namespaces.set(nb.name.text, lookup)
      }
    }
    if (!lookup && !resolved && aliasFiles.length && nb && ts.isNamedImports(nb)) {
      // workspace package specifier: follow the re-export chain to the source file and match it against the map
      const entry = resolveWorkspaceEntry(spec)
      if (entry) {
        const matches = (n) => {
          const chain = followExport(entry, n)
          return !!chain && chain.some((k) => aliasFiles.includes(k) || aliasFiles.includes(k.replace(/\/index$/, "")))
        }
        lookup = (n) => (map.components[n] && matches(n) ? map.components[n] : undefined)
      }
    }
    if (!lookup || !nb || !ts.isNamedImports(nb)) continue
    for (const el of nb.elements) {
      if (el.isTypeOnly) continue
      const imported = (el.propertyName ?? el.name).text
      const s = lookup(imported)
      if (!s) continue
      // renames never apply inside packages/ui/src: the definitions are edited by hand
      if (inUiSrc && s.rename) continue
      bindings.set(el.name.text, s)
      importedOf.set(el.name.text, imported)
      if (s.rename) importRecs.push({ decl: st, el, imported, local: el.name.text, module: spec, spec: s })
    }
  }

  const edits = []
  const counts = new Map()
  const reports = []
  const bump = (rule) => counts.set(rule, (counts.get(rule) ?? 0) + 1)
  const lineOf = (node) => sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
  const report = (node, rule, shape, why) => reports.push({ file: abs, line: lineOf(node), rule, shape, why })

  // ---- rename: collisions + import fix-up ---------------------------------
  const nl = text.includes("\r\n") ? "\r\n" : "\n"
  const importDecls = sf.statements.filter((s) => ts.isImportDeclaration(s))
  const topLevelBound = new Map() // local name -> module specifier ("" for declarations)
  for (const st of sf.statements) {
    if (ts.isImportDeclaration(st) && st.importClause && ts.isStringLiteral(st.moduleSpecifier)) {
      const m = st.moduleSpecifier.text
      const ic = st.importClause
      if (ic.name) topLevelBound.set(ic.name.text, m)
      const nb = ic.namedBindings
      if (nb && ts.isNamespaceImport(nb)) topLevelBound.set(nb.name.text, m)
      if (nb && ts.isNamedImports(nb)) for (const el of nb.elements) topLevelBound.set(el.name.text, ic.isTypeOnly || el.isTypeOnly ? "type:" + m : m)
    } else if ((ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isEnumDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st)) && st.name) {
      topLevelBound.set(st.name.text, "")
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) topLevelBound.set(d.name.text, "")
    }
  }
  const uiExactImports = (n) => topLevelBound.get(n) === "@boffmedia/ui"

  // collisions: an unaliased renamed component whose new name is already bound to something else
  for (const rec of [...importRecs]) {
    if (rec.local !== rec.imported) continue
    const nn = rec.spec.rename
    const bound = topLevelBound.get(nn)
    if (bound !== undefined && bound !== "@boffmedia/ui") {
      report(rec.el, `${rec.imported}->${nn}`, "collision", `new name ${nn} is already bound (${bound ? "import from " + bound : "local declaration"}); no edits for ${rec.imported} in this file`)
      bindings.delete(rec.local)
      importedOf.delete(rec.local)
      importRecs.splice(importRecs.indexOf(rec), 1)
    }
  }

  if (importRecs.length) {
    const byDecl = new Map()
    for (const rec of importRecs) {
      if (!byDecl.has(rec.decl)) byDecl.set(rec.decl, [])
      byDecl.get(rec.decl).push(rec)
    }
    const adds = [] // specifier texts to add to @boffmedia/ui
    const removed = new Map() // decl -> Set(element)
    const markRemoved = (decl, el) => {
      if (!removed.has(decl)) removed.set(decl, new Set())
      removed.get(decl).add(el)
    }
    for (const [decl, recs] of byDecl) {
      for (const rec of recs) {
        const nn = rec.spec.rename
        const aliased = rec.local !== rec.imported
        bump(`import:${rec.imported}->${nn}`)
        if (rec.module === "@boffmedia/ui") {
          if (!aliased && uiExactImports(nn)) markRemoved(decl, rec.el)
          else edits.push([(rec.el.propertyName ?? rec.el.name).getStart(sf), (rec.el.propertyName ?? rec.el.name).getEnd(), nn])
        } else {
          markRemoved(decl, rec.el)
          const spec = aliased ? `${nn} as ${rec.local}` : nn
          if (!(!aliased && uiExactImports(nn)) && !adds.includes(spec)) adds.push(spec)
        }
      }
    }
    // deletions
    const fullyDeleted = new Set()
    for (const [decl, set] of removed) {
      const ic = decl.importClause
      const els = ic.namedBindings.elements
      const kept = els.filter((e) => !set.has(e))
      if (!kept.length) {
        if (ic.name) {
          edits.push([ic.name.getEnd(), ic.namedBindings.getEnd(), ""])
        } else {
          fullyDeleted.add(decl)
        }
        continue
      }
      for (let i = 0; i < els.length; i++) {
        if (!set.has(els[i])) continue
        let j = i
        while (j + 1 < els.length && set.has(els[j + 1])) j++
        if (j + 1 < els.length) edits.push([els[i].getStart(sf), els[j + 1].getStart(sf), ""])
        else {
          let k = i - 1
          while (set.has(els[k])) k--
          edits.push([els[k].getEnd(), els[j].getEnd(), ""])
        }
        i = j
      }
    }
    // additions
    if (adds.length) {
      const target = importDecls.find((d) => {
        const ic = d.importClause
        if (!ic || ic.isTypeOnly || !ts.isStringLiteral(d.moduleSpecifier) || d.moduleSpecifier.text !== "@boffmedia/ui") return false
        const nb = ic.namedBindings
        return nb && ts.isNamedImports(nb) && nb.elements.some((e) => !(removed.get(d)?.has(e)))
      })
      if (target) {
        const els = target.importClause.namedBindings.elements
        const last = els[els.length - 1]
        const multi = text.slice(target.importClause.namedBindings.getStart(sf), els[0].getStart(sf)).includes("\n")
        let sep = ", "
        if (multi) {
          const lineStart = (pos) => text.lastIndexOf("\n", pos - 1) + 1
          const pre = text.slice(lineStart(last.getStart(sf)), last.getStart(sf))
          const pre0 = text.slice(lineStart(els[0].getStart(sf)), els[0].getStart(sf))
          const indent = /^\s*$/.test(pre) ? pre : /^\s*$/.test(pre0) ? pre0 : "  "
          sep = "," + nl + indent
        }
        edits.push([last.getEnd(), last.getEnd(), adds.map((a) => (multi ? "" : "") + sep + a).join("")])
      } else {
        const kept = importDecls.filter((d) => !fullyDeleted.has(d))
        const anchor = kept.length ? kept[kept.length - 1] : null
        const ref = anchor ?? [...fullyDeleted].pop()
        const q = ts.isStringLiteral(ref.moduleSpecifier) ? text[ref.moduleSpecifier.getStart(sf)] : '"'
        const semi = ref.getText(sf).trimEnd().endsWith(";") ? ";" : ""
        const stmt = `import { ${adds.join(", ")} } from ${q}@boffmedia/ui${q}${semi}`
        if (anchor) edits.push([anchor.getEnd(), anchor.getEnd(), nl + stmt])
        else {
          edits.push([ref.getStart(sf), ref.getEnd(), stmt])
          fullyDeleted.delete(ref)
        }
      }
    }
    for (const decl of fullyDeleted) {
      let end = decl.getEnd()
      if (text.startsWith("\r\n", end)) end += 2
      else if (text[end] === "\n") end += 1
      edits.push([decl.getStart(sf), end, ""])
    }
  }

  // names that are removed without a mechanical replacement: reported at the import and at every reference
  const refNames = new Map() // local name -> { imported, to }
  for (const [local, imported] of importedOf) {
    const s = bindings.get(local)
    if (s?.rename && local === imported) refNames.set(local, { imported, to: s.rename, jsx: false })
  }
  for (const st of importDecls) {
    if (!st.importClause || !ts.isStringLiteral(st.moduleSpecifier) || !isUiModule(st.moduleSpecifier.text)) continue
    const nb = st.importClause.namedBindings
    if (!nb || !ts.isNamedImports(nb)) continue
    for (const el of nb.elements) {
      const imported = (el.propertyName ?? el.name).text
      const c = map.components[imported]
      if (!c?.reportRename || inUiSrc) continue
      report(el, imported, "import-ref", `${imported} is removed -> ${c.reportRename}; replace by hand`)
      refNames.set(el.name.text, { imported, to: c.reportRename, jsx: true })
    }
  }
  if (refNames.size) {
    const scan = (n) => {
      if (ts.isIdentifier(n) && refNames.has(n.text)) {
        const p = n.parent
        const skip =
          ts.isImportSpecifier(p) ||
          ts.isImportClause(p) ||
          ((ts.isJsxOpeningElement(p) || ts.isJsxSelfClosingElement(p) || ts.isJsxClosingElement(p)) && p.tagName === n) ||
          (ts.isPropertyAccessExpression(p) && p.name === n) ||
          (ts.isPropertyAssignment(p) && p.name === n) ||
          (ts.isJsxAttribute(p) && p.name === n)
        if (!skip) {
          const r = refNames.get(n.text)
          report(n, r.imported, "identifier-ref", `non-JSX reference to ${r.imported} -> ${r.to}; replace by hand`)
        }
      }
      ts.forEachChild(n, scan)
    }
    scan(sf)
  }

  const specFor = (tag) => {
    if (ts.isIdentifier(tag)) return { name: tag.text, spec: bindings.get(tag.text) }
    if (ts.isPropertyAccessExpression(tag) && ts.isIdentifier(tag.expression) && namespaces.has(tag.expression.text))
      return { name: tag.name.text, spec: namespaces.get(tag.expression.text)(tag.name.text) }
    return {}
  }

  if (bindings.size || namespaces.size) {
    const visit = (node) => {
      if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) handleElement(node)
      ts.forEachChild(node, visit)
    }
    visit(sf)
  }

  function handleElement(el) {
    const { name, spec } = specFor(el.tagName)
    if (!spec) return
    if (spec.reportRename) {
      report(el.tagName, name, "jsx-ref", `${name} is removed -> ${spec.reportRename}; replace by hand`)
      return
    }
    const attrsMap = spec.attrs ?? {}
    const valuesMap = spec.values ?? {}
    const boolMap = spec.boolToEnum ?? {}
    const addMap = spec.addIfMissing ?? {}
    const hasRules =
      Object.keys(attrsMap).length || Object.keys(valuesMap).length || Object.keys(boolMap).length || Object.keys(addMap).length || spec.liveFromTone
    const finalNames = new Set()
    let hasSpread = false
    const removeAttr = (attr) => {
      const full = attr.getFullStart()
      const lead = text.slice(full, attr.getStart(sf))
      edits.push([/^\s*$/.test(lead) ? full : attr.getStart(sf), attr.getEnd(), ""])
    }
    // rename the tag (opening + closing); an aliased import keeps its local name
    if (spec.rename && (ts.isPropertyAccessExpression(el.tagName) || importedOf.get(name) === name)) {
      const nameNode = (tn) => (ts.isPropertyAccessExpression(tn) ? tn.name : tn)
      const o = nameNode(el.tagName)
      edits.push([o.getStart(sf), o.getEnd(), spec.rename])
      if (ts.isJsxOpeningElement(el) && ts.isJsxElement(el.parent)) {
        const c = nameNode(el.parent.closingElement.tagName)
        edits.push([c.getStart(sf), c.getEnd(), spec.rename])
      }
      bump(`${name}->${spec.rename}`)
    }
    for (const attr of el.attributes.properties) {
      if (ts.isJsxSpreadAttribute(attr)) {
        hasSpread = true
        if (hasRules) report(attr, `${name}`, "spread", "spread props may carry old prop names")
        continue
      }
      if (!ts.isIdentifier(attr.name)) continue
      const oldName = attr.name.text

      // boolToEnum: bare / {true} -> name="value"; {false} -> removed; anything else is reported
      if (Object.prototype.hasOwnProperty.call(boolMap, oldName)) {
        const [target, enumValue] = boolMap[oldName]
        const init0 = attr.initializer
        const ex = init0 && ts.isJsxExpression(init0) && init0.expression ? stripParens(init0.expression) : null
        finalNames.add(target)
        if (!init0 || (ex && ex.kind === ts.SyntaxKind.TrueKeyword)) {
          edits.push([attr.getStart(sf), attr.getEnd(), `${target}="${enumValue}"`])
          bump(`${name}.${oldName}->${target}:${enumValue}`)
        } else if (ex && ex.kind === ts.SyntaxKind.FalseKeyword) {
          removeAttr(attr)
          bump(`${name}.${oldName}:false->(dropped)`)
          finalNames.delete(target)
        } else report(attr, `${name}.${oldName}`, "computed", `boolean prop ${oldName} is not a literal; becomes ${target}="${enumValue}" by hand`)
        continue
      }

      const newName = Object.prototype.hasOwnProperty.call(attrsMap, oldName) ? attrsMap[oldName] : oldName
      finalNames.add(newName)
      const vmap = Object.prototype.hasOwnProperty.call(valuesMap, newName) ? valuesMap[newName] : null
      const init = attr.initializer
      let valueNode = null
      if (init) {
        if (isStr(init)) valueNode = init
        else if (ts.isJsxExpression(init) && init.expression) valueNode = stripParens(init.expression)
      }
      const valueIsLiteral = valueNode && isStr(valueNode)

      // liveFromTone: tone="live" -> bare `live`
      if (spec.liveFromTone && oldName === "tone") {
        if (valueIsLiteral && valueNode.text === "live") {
          edits.push([attr.getStart(sf), attr.getEnd(), "live"])
          bump(`${name}.tone:live->live`)
          continue
        }
        if (valueNode && !valueIsLiteral) {
          report(attr, `${name}.tone`, ts.isConditionalExpression(valueNode) ? "conditional" : "computed", "tone not a literal; may hold default|new|live")
        }
      }

      if (vmap && valueNode && spec.valuesDeep) {
        const leaf = (n, top) => {
          n = stripParens(n)
          if (isStr(n)) {
            const v = n.text
            if (Object.prototype.hasOwnProperty.call(vmap, v)) {
              const nv = vmap[v]
              if (nv === null) {
                if (top) {
                  removeAttr(attr)
                  bump(`${name}.${newName}:${v}->(dropped)`)
                } else report(n, `${name}.${newName}`, "computed", `nested value ${v} would drop the attribute`)
                return
              }
              const q = text[n.getStart(sf)]
              edits.push([n.getStart(sf), n.getEnd(), q === "`" || q === "'" || q === '"' ? q + nv + q : `"${nv}"`])
              bump(`${name}.${newName}:${v}->${nv}`)
            }
          } else if (ts.isConditionalExpression(n)) {
            leaf(n.whenTrue, false)
            leaf(n.whenFalse, false)
          } else if (ts.isBinaryExpression(n) && (n.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken || n.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
            leaf(n.left, false)
            leaf(n.right, false)
          } else report(n, `${name}.${newName}`, "computed", "value not a literal; may hold an old value")
        }
        leaf(valueNode, true)
      } else if (vmap && valueNode) {
        if (valueIsLiteral) {
          const v = valueNode.text
          if (Object.prototype.hasOwnProperty.call(vmap, v)) {
            const nv = vmap[v]
            if (nv === null) {
              const full = attr.getFullStart()
              const lead = text.slice(full, attr.getStart(sf))
              edits.push([/^\s*$/.test(lead) ? full : attr.getStart(sf), attr.getEnd(), ""])
              bump(`${name}.${newName}:${v}->(dropped)`)
              continue
            }
            const q = text[valueNode.getStart(sf)]
            const lit = q === "`" || q === "'" || q === '"' ? q + nv + q : `"${nv}"`
            edits.push([valueNode.getStart(sf), valueNode.getEnd(), lit])
            bump(`${name}.${newName}:${v}->${nv}`)
          }
        } else if (!(spec.liveFromTone && oldName === "tone")) {
          report(attr, `${name}.${newName}`, ts.isConditionalExpression(valueNode) ? "conditional" : "computed", "value not a literal; may hold an old value")
        }
      }

      if (newName !== oldName) {
        edits.push([attr.name.getStart(sf), attr.name.getEnd(), newName])
        bump(`${name}.${oldName}->${newName}`)
      }

      if (spec.objectKeys && init && ts.isJsxExpression(init) && init.expression) {
        const scan = (n) => {
          if (ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n)) {
            const k = n.name && (ts.isIdentifier(n.name) || ts.isStringLiteral(n.name)) ? n.name.text : null
            if (k && Object.prototype.hasOwnProperty.call(spec.objectKeys, k)) report(n, `${name}.${oldName}[].${k}`, "object-key", `option object key ${k} -> ${spec.objectKeys[k]}`)
          }
          ts.forEachChild(n, scan)
        }
        scan(init.expression)
      }
    }

    // addIfMissing: after all other rewrites; a spread may already carry the prop, so it is reported instead
    if (!hasSpread) {
      const ins = Object.entries(addMap)
        .filter(([n]) => !finalNames.has(n))
        .map(([n, v]) => {
          bump(`${name}+${n}=${v}`)
          return ` ${n}=${v}`
        })
        .join("")
      if (ins) edits.push([el.tagName.getEnd(), el.tagName.getEnd(), ins])
    }
  }

  // option arrays declared elsewhere in files that use a component with objectKeys
  const keyed = new Map()
  for (const [, spec] of bindings) if (spec.objectKeys) for (const k of Object.keys(spec.objectKeys)) keyed.set(k, spec.objectKeys[k])
  if (keyed.size) {
    const seen = new Set(reports.filter((r) => r.shape === "object-key").map((r) => r.line))
    const scan = (n) => {
      if (ts.isArrayLiteralExpression(n) && n.elements.length && n.elements.every((e) => ts.isObjectLiteralExpression(e))) {
        for (const e of n.elements)
          for (const p of e.properties)
            if (ts.isPropertyAssignment(p) && p.name && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)) && keyed.has(p.name.text)) {
              const line = lineOf(p)
              if (!seen.has(line)) {
                seen.add(line)
                report(p, `option-array[].${p.name.text}`, "object-key", `candidate option key ${p.name.text} -> ${keyed.get(p.name.text)}`)
              }
            }
      }
      ts.forEachChild(n, scan)
    }
    scan(sf)
  }

  let out = text
  if (edits.length) {
    edits.sort((a, b) => b[0] - a[0] || b[1] - a[1])
    for (let i = 1; i < edits.length; i++) if (edits[i][1] > edits[i - 1][0]) throw new Error(`overlapping edits in ${abs}`)
    for (const [s, e, t] of edits) out = out.slice(0, s) + t + out.slice(e)
  }
  return { out, counts, reports }
}

function* walk(dir) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    if (e.isSymbolicLink()) continue
    if (e.name.toLowerCase().startsWith(".env")) continue
    const p = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (SKIP_DIR_NAMES.has(e.name) || isSkipped(p)) continue
      yield* walk(p)
    } else if (/\.tsx?$/.test(e.name) && !e.name.endsWith(".d.ts") && !isSkipped(p)) yield p
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2))
  const map = await loadMap(args.map)
  for (const s of map.skip) SKIP_PATHS.push(s)
  const mentioned = Object.keys(map.components)
  const kitIndex = buildKitIndex(map.kits)
  const roots = (args.roots.length ? args.roots.map((r) => path.resolve(r)) : DEFAULT_ROOTS.map((r) => path.join(REPO, r)))
  const perRule = new Map()
  const perRoot = new Map()
  const perRootReports = new Map()
  const perFile = []
  const reports = []
  let total = 0
  let scanned = 0
  const seenFiles = new Set()

  for (const root of roots) {
    if (!fs.existsSync(root)) {
      console.error(`root not found: ${root}`)
      continue
    }
    let rootChanges = 0
    let rootReports = 0
    const files = fs.statSync(root).isFile() ? [root] : [...walk(root)]
    for (const f of files) {
      const key = norm(f)
      if (seenFiles.has(key) || isSkipped(f)) continue
      seenFiles.add(key)
      scanned++
      const text = fs.readFileSync(f, "utf8")
      if (map.scanAll ? !mentioned.some((n) => text.includes(n)) : !text.includes("<")) continue
      const r = processFile(f, text, map, kitIndex)
      reports.push(...r.reports)
      rootReports += r.reports.length
      let n = 0
      for (const [rule, c] of r.counts) {
        n += c
        perRule.set(rule, (perRule.get(rule) ?? 0) + c)
      }
      if (n) {
        perFile.push([f, n])
        rootChanges += n
        total += n
        if (!args.dry && r.out !== text) fs.writeFileSync(f, r.out)
      }
    }
    perRoot.set(root, rootChanges)
    perRootReports.set(root, rootReports)
  }

  const out = []
  out.push(`${args.dry ? "DRY RUN (nothing written)" : "WRITE"} map=${args.map} files-scanned=${scanned}`)
  if (kitIndex.missing.length) out.push(`kit files not found: ${kitIndex.missing.join(", ")}`)
  out.push("", "per root:")
  for (const [r, n] of perRoot) out.push(`  ${n}\t${rel(r) || r}`)
  out.push("", "per file:")
  for (const [f, n] of perFile.sort((a, b) => a[0].localeCompare(b[0]))) out.push(`  ${n}\t${rel(f)}`)
  out.push("", "per rule:")
  for (const [r, n] of [...perRule].sort((a, b) => a[0].localeCompare(b[0]))) out.push(`  ${n}\t${r}`)
  out.push("", `total changes: ${total} in ${perFile.length} files`)
  const byShape = new Map()
  for (const r of reports) byShape.set(r.shape, (byShape.get(r.shape) ?? 0) + 1)
  out.push("", `reported, not rewritten: ${reports.length}` + (reports.length ? ` (${[...byShape].map(([s, n]) => `${s}=${n}`).join(", ")})` : ""))
  for (const r of reports.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)) out.push(`  ${rel(r.file)}:${r.line}\t${r.shape}\t${r.rule}\t${r.why}`)
  out.push("", "reports per root:")
  for (const [r, n] of perRootReports) out.push(`  ${n}\t${rel(r) || r}`)
  console.log(out.join("\n"))
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
