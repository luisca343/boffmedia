#!/usr/bin/env node
// Design-system convention guard. Fails CI on mechanical footguns that type-check
// can't catch.
//
// Boffmedia v3 (BOFFMEDIA_V3.md §3) — checked on the Boffmedia roots:
//   1. Unspaced `+`/`-` inside a Tailwind arbitrary `calc(...)` — invalid CSS,
//      silently dropped by the browser (the ToolShell dropdown-offset bug class).
//   2. Raw `[clip-path:polygon(...)]` in className whose shape IS one of the named
//      utilities — should be `cut` / `cut-seal` / `cut-corner` / `cut-tag`.
// Genuine one-off polygons (diamonds, single-corner cuts, asymmetric shapes) are
// left alone: only the four utility-shaped patterns are flagged.
//
// SmartRotom v3 (SMARTROTOM_V3.md §3/§4) — checked on the *migrated* roots only
// (legacy apps are grandfathered until they migrate; see the migration table):
//   3. Cross-design-system imports — a SmartRotom file pulling a Boffmedia-owned
//      primitive (`@/components/ui/*`, `@/components/boffmedia/*`). CLAUDE.md
//      forbids crossing the two systems; the migrated apps are clean and must stay so.
//   4. Dynamic Tailwind class fragments (`bg-${x}`, `text-${x}`…) — the JIT cannot
//      see them, so the class silently never compiles (audit gap G2).
//
// Kit ladder (scripts/lib/v3-ladder.mjs — pure rules, shared with ladder-guard.test.ts):
//   6. L1-L13 size/motion/z/tone ladders on packages/ui/src/{primitives,datakit,giveaways,catalog,
//      tools,changelog,markdown} and apps/web/src/components/boffmedia/ui/{catalog,tools} (.ts and .tsx,
//      never *.test.ts): duration-[Nms], [--cut…:] literals, disabled opacity, off-ladder heights,
//      text-xs…3xl, numeric z-N and arbitrary z-[N], text-danger, animate-[k-…], ariaLabel, legacy
//      aliases (text-signal, --info-soft, mono-label). C1 hand-drawn captions (kit roots minus
//      primitives), I1 self-imports of @boffmedia/ui and A1 web-only dk-* animations (all of
//      packages/ui/src). Allow-list: LADDER_ALLOW, max 12 entries, one reason each; an entry (or one of
//      its rules) that matches nothing is itself a violation, so the list cannot rot.
//   Flags: --ladder-only (skip every other check), --root <path> (ladder on one folder; implies
//   --ladder-only, skips the stale-allow check unless the allowed files are inside it).
//   Platform roots (PLATFORM_ROOTS in v3-ladder.mjs: events, tournaments, community, profile, landing, admin…):
//   L13 (text-8|9), A2 (role=button) and A3 (raw <table>, platform only) apply to them. They are scanned only with
//   --platform (alone: ladder only, prints the per-root baseline) or --root under one of them (implies it), until
//   PLATFORM_DEFAULT is switched on. --root accepts a folder or a single file; paths with ( ) and [ ] are literal.
//   Tool roots (TOOL_ROOTS: packages/tools/*/src, the MH / Mewgenics web specimens, the (herramientas) routes) get
//   the same set plus A3, minus three wholly frozen engine folders (TOOL_EXCLUDE). They are scanned only with --tool
//   (alone: ladder only) or --root under one of them (implies it), until TOOL_DEFAULT is switched on. Both print a
//   per-root "rule -> count" baseline.
//
// The unspaced-calc() rule (1) is deliberately NOT applied to the SmartRotom roots:
// Tailwind v3 normalizes math operators inside `calc()` for both arbitrary values and
// arbitrary properties (verified — `calc(100dvh-3rem)` and `calc(100dvh_-_3rem)` emit
// identical CSS), so it is a spacing convention, not a correctness bug.
import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { posix } from "node:path";
import {
  LADDER_ALLOW,
  LADDER_ROOTS,
  PLATFORM_DEFAULT,
  PLATFORM_ROOTS,
  TOOL_DEFAULT,
  TOOL_ROOTS,
  UI_ROOT,
  checkAllow,
  ladderRootOf,
  parseViolation,
  rulesFor,
  scanLadder,
} from "./lib/v3-ladder.mjs";

const ARGV = process.argv.slice(2);
const rootFlag = ARGV.indexOf("--root");
const ROOT_FILTER = rootFlag >= 0 ? (ARGV[rootFlag + 1] ?? "").replace(/\\/g, "/").replace(/\/+$/, "") : null;
// --platform adds the platform roots (PLATFORM_ROOTS) to the ladder scan; a --root under one of them implies it.
// Until the last group switches the default on (PLATFORM_DEFAULT in v3-ladder.mjs), the plain run skips them.
const UNDER_PLATFORM = ROOT_FILTER !== null && PLATFORM_ROOTS.some((r) => ROOT_FILTER === r || ROOT_FILTER.startsWith(r + "/"));
const PLATFORM = ARGV.includes("--platform") || UNDER_PLATFORM;
// --tool does the same for the tool roots (TOOL_ROOTS: packages/tools/*/src, tool specimens, (herramientas) routes);
// a --root under one of them implies it. Until TOOL_DEFAULT is switched on (end of phase 4) the plain run skips them.
const UNDER_TOOL = ROOT_FILTER !== null && TOOL_ROOTS.some((r) => ROOT_FILTER === r || ROOT_FILTER.startsWith(r + "/"));
const TOOL = ARGV.includes("--tool") || UNDER_TOOL;
const LADDER_ONLY = ARGV.includes("--ladder-only") || ROOT_FILTER !== null || ARGV.includes("--platform") || ARGV.includes("--tool");

const BM_ROOTS = ["apps/web/src/components/boffmedia", "apps/web/src/app/(boffmedia)"];

// Only the surfaces that have actually been migrated to the SmartRotom v3 system.
// Add a root here as each remaining app is migrated — that is what makes the guard
// ratchet forward instead of being disabled by the legacy tree's 85 violations.
// The guard used to list only the migrated app dirs, which left `app/smartrotom` and
// `components/smartrotom` themselves OUTSIDE every root — so the shell and the chrome
// (RotomNav, the main nav) were never scanned, and SMARTROTOM_V3.md §3's claim that the
// chrome is "clean (0 imports)" passed CI while being false. The roots are now the two
// trees, with the remaining debt pinned in CROSS_DS_BASELINE below.
const SR_ROOTS = [
  "apps/web/src/app/smartrotom",
  "apps/web/src/components/smartrotom",
];

// Known cross-design-system imports, per file. This is a RATCHET, not an exemption: the
// count may only go DOWN. Adding an import to a listed file fails the build, and so does
// the first one in any file not listed. When a file is cleaned, drop its entry.
//
// 2026-08-23: these numbers are measured, and they are the FIRST measured ones.
// `listFiles` shelled out through cmd.exe on Windows, where single quotes are not
// stripped, so every pathspec arrived at git quoted, matched nothing, and the
// guard scanned zero files while printing its ✓. The "everything reached 0" note
// that used to sit here was written against that blind run. The imports below
// were never removed — they were never seen. Same ratchet contract as before: a
// count may only go DOWN, and a file that reaches 0 gets its entry dropped.
const CROSS_DS_BASELINE = {
  "apps/web/src/app/smartrotom/bidkea/page.tsx": 2,
  "apps/web/src/app/smartrotom/camara/_components/CameraBottomControls.tsx": 1,
  "apps/web/src/app/smartrotom/camara/_components/CameraControls.tsx": 1,
  "apps/web/src/app/smartrotom/camara/_components/CameraZoomSlider.tsx": 1,
  "apps/web/src/app/smartrotom/camara/_components/GalleryView.tsx": 1,
  "apps/web/src/app/smartrotom/camara/_components/ScreenshotPreviewDialog.tsx": 2,
  "apps/web/src/app/smartrotom/liga/camaralucha/page.tsx": 1,
  "apps/web/src/app/smartrotom/liga/page.tsx": 1,
  "apps/web/src/app/smartrotom/mina/_components/LinkMina.tsx": 1,
  "apps/web/src/app/smartrotom/mina/drops/page.tsx": 1,
  "apps/web/src/app/smartrotom/mina/jugar/page.tsx": 2,
  "apps/web/src/components/smartrotom/apps/App.tsx": 1,
};

// The wingull / auth / battlesim zones belong to no design system and used to be watched
// by nothing — their legacy shadcn (`components/ui`) usage could grow freely. Same ratchet
// contract as CROSS_DS_BASELINE: counts may only go DOWN; when a file is cleaned, drop its
// entry. Imports of `components/boffmedia` are deliberately NOT counted here — adopting
// the live design system is the direction these zones should move in.
const ORPHAN_ROOTS = [
  "apps/web/src/app/wingull",
  "apps/web/src/app/auth",
  "apps/web/src/app/battlesim",
];

const LEGACY_UI = ["apps/web/src/components/ui/"];

// Measured for the first time on 2026-08-23, for the same reason as
// CROSS_DS_BASELINE above — the file listing had never returned anything.
const ORPHAN_LEGACY_BASELINE = {
  // The two battlesim entries are gone (2026-09-02): the engine moved to
  // @boffmedia/tools-battlesim, where the legacy shadcn primitives it used are
  // not reachable at all — PokemonDetail now renders @boffmedia/ui's Popover
  // and Tabs, and PokemonElement its Button.
  "apps/web/src/app/wingull/_components/MovingSection.tsx": 1,
  "apps/web/src/app/wingull/invitacion/[id]/_components/InvitacionForm.tsx": 5,
  "apps/web/src/app/wingull/invitacion/[id]/_components/InvitacionNoEncontrada.tsx": 2,
  "apps/web/src/app/wingull/invitacion/[id]/_components/InvitacionUsada.tsx": 2,
  "apps/web/src/app/wingull/page.tsx": 2,
  "apps/web/src/app/wingull/pueblos/_components/PueblosView.tsx": 1,
};

function listFiles(roots, { untracked = false } = {}) {
  const out = [];
  for (const root of roots) {
    let res = "";
    try {
      // execFileSync, NOT execSync: the latter goes through a shell, and on
      // Windows that shell is cmd.exe, which does not strip single quotes. The
      // pathspec then arrived at git as the literal `'apps/…/*.tsx'` — quotes
      // included — matched nothing, and every root came back empty. The guard
      // printed its ✓ having read zero files. Passing argv directly means no
      // shell and no quoting, so the pathspec is identical on every platform.
      // The ladder also reads files that are not tracked yet (new kit files are written before they are added).
      // The root goes in as a LITERAL pathspec (a folder or a single file), never as `root/*.tsx`: once a
      // wildcard follows, git reads `[id]` / `[slug]` in a Next route folder as a character class and
      // matches nothing there. A wildcard-free pathspec is compared literally first, so folders with
      // parentheses or brackets and file roots (error.tsx) all list. The extension filter is below.
      const args = ["ls-files", ...(untracked ? ["--cached", "--others", "--exclude-standard"] : []), "--", root];
      res = execFileSync("git", args, { encoding: "utf8" });
    } catch { /* root may be empty */ }
    for (const f of res.split("\n").map((s) => s.trim()).filter(Boolean)) {
      if (!/\.tsx?$/.test(f)) continue;
      // `git ls-files` reads the INDEX, so a file that is staged but has since been deleted
      // from the working tree is still listed. Reading it throws ENOENT and takes the whole
      // check down with it — a deleted file is not a convention violation.
      if (existsSync(f) && !out.includes(f)) out.push(f);
    }
  }
  return out;
}

// A SmartRotom file must not import a Boffmedia-owned primitive. The rule is about the
// DEPENDENCY, not how it is spelled: matching only `@/components/…` let a relative
// `../../ui/navigation/Link` through (components/smartrotom/apps/App.tsx did exactly that).
//
// A relative specifier cannot be matched textually — from `notas/_components/overlays/`,
// `../ui/ThemedLayer` is the app's OWN barrel, while from `components/smartrotom/apps/`,
// `../../ui/navigation/Link` is Boffmedia. Same text, opposite verdicts. So resolve it
// against the importing file's directory and ask where it actually lands.
const BM_OWNED = ["apps/web/src/components/ui/", "apps/web/src/components/boffmedia/"];
const IMPORT_FROM = /(?:from|import)\s+["']([^"']+)["']/;

function importLandsIn(file, line, roots) {
  const m = line.match(IMPORT_FROM);
  if (!m) return false;
  const spec = m[1];

  const target = spec.startsWith("@/")
    ? posix.join("apps/web/src", spec.slice(2))
    : spec.startsWith(".")
      ? posix.normalize(posix.join(posix.dirname(file), spec))
      : null; // a bare package name is never a local primitive

  return target !== null && roots.some((root) => (target + "/").startsWith(root));
}

const isCrossDs = (file, line) => importLandsIn(file, line, BM_OWNED);

// `bg-${tone}`, `text-${c}-300`, `border-${x}` … inside a template literal. The JIT
// only sees literal class strings, so these silently never compile. Full-class maps
// (`{ red: "bg-red-500" }`) are the fix.
const DYNAMIC_CLASS = /\b(?:bg|text|border|from|to|via|ring|fill|stroke|shadow)-(?:\w+-)*\$\{/;

// Comment lines are prose, not code — the convention docs quote the very patterns we
// ban (`bg-${t}`), so matching them would flag the warning against the bug as the bug.
const IS_COMMENT = /^\s*(?:\/\/|\/\*|\*)/;

// Same problem, one layer up: the showcase EXPLAINS the rule, and it does so in JSX
// prose props — `note="…nunca text-wp-rarity-${r}, que el JIT jamás compilaría"`. Those
// are quoted strings, not comments, so IS_COMMENT never saw them and the guard flagged
// the warning against the bug as the bug.
//
// The discriminator is exact rather than a heuristic: `${…}` only interpolates inside a
// BACKTICK literal. In a '…' or "…" string it is inert text that can never become a
// class name, so blanking those spans before testing costs the guard nothing — a real
// `className={`bg-${t}`}` lives in backticks and still trips. Escaped quotes are skipped
// so an apostrophe inside a double-quoted note cannot swallow the rest of the line.
const QUOTED = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g;
const withoutQuotedProse = (line) => line.replace(QUOTED, '""');

// Unspaced binary +/- inside a calc value. High precision: the operator must sit
// immediately after a value terminator — `%`, `)`, or `<digit><length-unit>` — and
// immediately before a value start (digit / `.` / `(` / `var(` / `calc(`). This
// deliberately ignores hyphens inside custom-property names (`var(--nav-h)`), unary
// minus (`calc(-1*…)`), and `*`/`/` (which need no spaces). Spaced (`_-_`) is fine.
const UNIT = "px|rem|em|vh|vw|dvh|dvw|dvi|svh|lvh|vmin|vmax|ch|ex|fr|pt|pc|in|cm|mm|q";
const UNSPACED_CALC = new RegExp(
  String.raw`(?:%|\)|\d(?:${UNIT}))[+\-](?:[\d.(]|var\(|calc\()`,
  "i",
);

// The four utility-shaped polygons (numeric px or var(--cut)). N is captured and
// both corners must match; one-off shapes don't fit these and are ignored.
const N = String.raw`(?:\d+px|var\(--cut\))`;
const SHAPED = [
  [new RegExp(String.raw`\[clip-path:polygon\(0_0,calc\(100%_-_(${N})\)_0,100%_\1,100%_100%,0_100%\)\]`), "cut-corner"],
  [new RegExp(String.raw`\[clip-path:polygon\(0_0,100%_0,100%_calc\(100%_-_(${N})\),calc\(100%_-_\1\)_100%,0_100%\)\]`), "cut-tag"],
  [new RegExp(String.raw`\[clip-path:polygon\((${N})_0,100%_0,100%_calc\(100%_-_\1\),calc\(100%_-_\1\)_100%,0_100%,0_\1\)\]`), "cut-seal"],
  [new RegExp(String.raw`\[clip-path:polygon\((${N})_0,100%_0,calc\(100%_-_\1\)_100%,0_100%\)\]`), "cut"],
];

// `.cut` is the slanted parallelogram — the pill/button shape. Its clip runs
// straight through the left and right edges, so a CSS `border` on the same
// element loses those two sides entirely and the two diagonals are never drawn:
// the outline collapses into a pair of loose horizontal rules. The fix is one of
// `cut-edge-slant` / `-slant-l` / `-slant-r`, which paint the missing diagonals
// as geometry (or `.cut-frame`, which draws the whole outline that way).
//
// Only `.cut` is checked. The chamfer shapes (`cut-corner`, `cut-tag`,
// `cut-seal`) keep every axis-aligned edge, so a real border still draws them
// and their `-edge` partner is a refinement, not a correctness fix — and at
// least one card deliberately strokes its own chamfer with a filled triangle
// instead (CategoryLanding's external link).
// Double-quoted spans only. A className is written as a double-quoted literal
// everywhere in this tree; a template literal that happened to hold classes
// would be missed, which keeps the guard silent rather than wrong.
const CLASS_STR = /"([^"]*)"/g;
const SLANT_STROKES = new Set(["cut-edge-slant", "cut-edge-slant-l", "cut-edge-slant-r"]);

function checkCutBorder(file, line, i) {
  for (const m of line.matchAll(CLASS_STR)) {
    const raw = m[1];
    if (!raw) continue;
    const cls = raw.split(/\s+/);
    if (!cls.includes("cut")) continue;
    if (cls.some((c) => SLANT_STROKES.has(c))) continue;
    // `border-0` / `border-none` remove the border rather than asking for one.
    const bordered = cls.some((c) => /^(?:hover:|focus:|focus-visible:)?border(?:-|$)/.test(c) && !/^border-(?:0|none)$/.test(c));
    if (bordered) {
      violations.push(
        `${file}:${i + 1}  \`.cut\` + \`border\` without a slant stroke — the clip removes the left/right borders and leaves both diagonals undrawn; add \`cut-edge-slant\` (or use \`.cut-frame\`)`,
      );
      return;
    }
  }
}

const violations = [];
// Every non-ladder check reads nothing under --ladder-only / --root.
const listOther = (roots) => (LADDER_ONLY ? [] : listFiles(roots));

// Keyboard focus on clipped controls. A `clip-path` removes an element's outline
// together with the corner it cuts, so a focusable `cut-*` element with no focus
// recipe shows NOTHING when tabbed to — the 2026-12 audit found nine of them in
// the kit and the site chrome. The recipes live in @boffmedia/tailwind-config
// (`focus-ring` / `focus-inset` / `focus-edge` / `focus-cut`).
//
// Scans each opening tag of a focusable element (`<button>`, `<a>`, `<Link>`, or
// anything with role="button" / tabIndex) as a unit, so a className split
// across lines is still one tag. Only LITERAL class strings are read: a shape
// that arrives through a constant (`cn(BTN_BASE, …)`) is invisible here, which
// keeps the guard silent rather than wrong. Any `focus-visible:` utility counts
// as a deliberate treatment — a tool with its own skin (mewgenics' red ring)
// is not forced onto the kit's recipes. Escape hatch: a `v3-focus-ok` comment
// inside the tag.
const CLIP_CLASS = /^(?:[\w-]+:)*cut(?:-frame|-tag|-corner|-seal|-slant-[lr]|-bl|-notch)?$/;
const FOCUS_CLASS = /^(?:focus-(?:ring|inset|edge|cut)|(?:[\w&[\]-]+:)*focus-visible:.+|has-\[:focus-visible\]:.+)$/;
const FOCUSABLE_OPEN = /<(?:button|a|Link)(?=[\s>])|<[A-Za-z][\w.]*(?=[^>]*\b(?:role="button"|tabIndex=))/g;

/** The text of a JSX opening tag starting at `from`, ending at the `>` that is
 *  not inside a string, a template literal or a `{…}` expression. */
function openingTag(src, from) {
  let depth = 0;
  let quote = null;
  for (let i = from + 1; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth--;
    else if (c === ">" && depth === 0) return src.slice(from, i + 1);
  }
  return "";
}

function checkClippedFocus(file, src) {
  for (const m of src.matchAll(FOCUSABLE_OPEN)) {
    const tag = openingTag(src, m.index);
    // tabIndex={-1} is a programmatic focus target (a dialog panel), never a Tab stop.
    if (!tag || tag.includes("v3-focus-ok") || /tabIndex=\{-1\}/.test(tag)) continue;
    const classes = [...tag.matchAll(/"([^"]*)"|`([^`]*)`/g)].flatMap((q) => (q[1] ?? q[2]).split(/\s+/));
    if (!classes.some((c) => CLIP_CLASS.test(c))) continue;
    if (classes.some((c) => FOCUS_CLASS.test(c))) continue;
    const line = src.slice(0, m.index).split("\n").length;
    violations.push(
      `${file}:${line}  clipped focusable element with no focus recipe — the clip-path removes the outline; add \`focus-edge\` (bordered cut-*), \`focus-cut\` (.cut-frame) or \`focus-inset\``,
    );
  }
}

// The kit and the tool packages are Boffmedia too: they are where most clipped
// controls are born, so the focus rule reads them as well as the app roots.
const FOCUS_ROOTS = [...BM_ROOTS, "packages/ui/src", "packages/tools"];

function checkCalc(file, line, i) {
  if (line.includes("calc(") && UNSPACED_CALC.test(line)) {
    violations.push(`${file}:${i + 1}  unspaced calc() — add spaces (\`_-_\`/\`_+_\`); unspaced +/- is invalid CSS and silently dropped`);
  }
}

for (const file of listOther(BM_ROOTS)) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    checkCalc(file, line, i);
    checkCutBorder(file, line, i);
    for (const [re, util] of SHAPED) {
      if (re.test(line)) {
        violations.push(`${file}:${i + 1}  utility-shaped clip-path — use \`${util}\` (BOFFMEDIA_V3.md §3)`);
        break;
      }
    }
  });
}

for (const file of listOther(FOCUS_ROOTS)) {
  if (!file.endsWith(".tsx")) continue;
  checkClippedFocus(file, readFileSync(file, "utf8"));
}

const crossDsSeen = {};

for (const file of listOther(SR_ROOTS)) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (IS_COMMENT.test(line)) return;
    if (isCrossDs(file, line)) {
      (crossDsSeen[file] ??= []).push(i + 1);
    }
    if (DYNAMIC_CLASS.test(withoutQuotedProse(line))) {
      violations.push(`${file}:${i + 1}  dynamic Tailwind class — the JIT can't see \`bg-\${…}\`; use a full-class map (SMARTROTOM_V3.md §4)`);
    }
  });
}

// Cross-DS is ratcheted rather than absolute: the baseline pins the known legacy debt, and
// only a count that GREW is a violation. A count that shrank is progress — the guard says so
// and asks for the baseline to be lowered, which is what stops the debt creeping back.
for (const [file, lines] of LADDER_ONLY ? [] : Object.entries(crossDsSeen)) {
  const allowed = CROSS_DS_BASELINE[file] ?? 0;
  if (lines.length > allowed) {
    const where = lines.join(", ");
    violations.push(
      allowed === 0
        ? `${file}:${lines[0]}  cross-design-system import — SmartRotom must not import Boffmedia primitives (SMARTROTOM_V3.md §3)`
        : `${file}  cross-design-system imports grew ${allowed} → ${lines.length} (lines ${where}) — SMARTROTOM_V3.md §3`,
    );
  }
}

for (const [file, allowed] of LADDER_ONLY ? [] : Object.entries(CROSS_DS_BASELINE)) {
  const actual = crossDsSeen[file]?.length ?? 0;
  if (actual < allowed && existsSync(file)) {
    violations.push(
      `${file}  cross-DS imports are down to ${actual} (baseline says ${allowed}) — lower it to ${actual} in CROSS_DS_BASELINE so the guard ratchets forward`,
    );
  }
}

// Same ratchet, orphan zones: legacy `components/ui` imports may only go down.
const orphanSeen = {};

for (const file of listOther(ORPHAN_ROOTS)) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (IS_COMMENT.test(line)) return;
    if (importLandsIn(file, line, LEGACY_UI)) {
      (orphanSeen[file] ??= []).push(i + 1);
    }
  });
}

for (const [file, lines] of LADDER_ONLY ? [] : Object.entries(orphanSeen)) {
  const allowed = ORPHAN_LEGACY_BASELINE[file] ?? 0;
  if (lines.length > allowed) {
    const where = lines.join(", ");
    violations.push(
      allowed === 0
        ? `${file}:${lines[0]}  legacy shadcn import in an unguarded zone — don't add components/ui usage here`
        : `${file}  legacy shadcn imports grew ${allowed} → ${lines.length} (lines ${where})`,
    );
  }
}

for (const [file, allowed] of LADDER_ONLY ? [] : Object.entries(ORPHAN_LEGACY_BASELINE)) {
  const actual = orphanSeen[file]?.length ?? 0;
  if (actual < allowed && existsSync(file)) {
    violations.push(
      `${file}  legacy shadcn imports are down to ${actual} (baseline says ${allowed}) — lower it to ${actual} in ORPHAN_LEGACY_BASELINE so the guard ratchets forward`,
    );
  }
}

// Boffmedia reached zero legacy shadcn imports on 2026-12-04 (phase 4 of the design-system
// consolidation), so this one is absolute, not a ratchet: Boffmedia code and the shared
// packages render @boffmedia/ui. `components/ui/navigation` etc. are not the legacy layer.
const LEGACY_PRIMITIVES = ["apps/web/src/components/ui/primitives/"];

for (const file of listOther([...BM_ROOTS, "packages"])) {
  readFileSync(file, "utf8").split("\n").forEach((line, i) => {
    if (IS_COMMENT.test(line)) return;
    if (importLandsIn(file, line, LEGACY_PRIMITIVES)) {
      violations.push(`${file}:${i + 1}  legacy shadcn primitive in Boffmedia — use the @boffmedia/ui equivalent`);
    }
  });
}

// Kit ladder guard (rule 6): the rules live in scripts/lib/v3-ladder.mjs.
const underRoot = (f) => ROOT_FILTER === null || f === ROOT_FILTER || f.startsWith(ROOT_FILTER + "/");
const PLATFORM_ON = PLATFORM || PLATFORM_DEFAULT;
const TOOL_ON = TOOL || TOOL_DEFAULT;
// --root lists just that folder or file (literal pathspec); otherwise every ladder root, plus the platform ones when on.
const ladderRootsToList = ROOT_FILTER !== null ? [ROOT_FILTER] : [...LADDER_ROOTS, UI_ROOT, ...(PLATFORM_ON ? PLATFORM_ROOTS : []), ...(TOOL_ON ? TOOL_ROOTS : [])];
const ladderFiles = listFiles(ladderRootsToList, { untracked: true }).filter(underRoot);
const scan = scanLadder(
  ladderFiles.map((path) => ({ path, text: readFileSync(path, "utf8") })),
  LADDER_ALLOW,
  { platform: PLATFORM_ON, tool: TOOL_ON },
);
const ladderViolations = scan.violations.slice().sort((a, b) => {
  const pa = parseViolation(a);
  const pb = parseViolation(b);
  return pa.file === pb.file ? pa.line - pb.line : pa.file < pb.file ? -1 : 1;
});
// A partial scan cannot prove an allow entry stale, so it is only checked when its file was scanned.
const scannedSet = new Set(ladderFiles);
// An entry for a file under a root that is not scanned in this run (the platform roots, until they are on) is out of scope too.
const allowInScope = Object.fromEntries(
  Object.entries(LADDER_ALLOW).filter(([f]) => rulesFor(f, PLATFORM_ON, TOOL_ON).length > 0 && (ROOT_FILTER === null || scannedSet.has(f))),
);
const allowProblems = checkAllow(allowInScope, scan.used);
violations.push(...ladderViolations, ...allowProblems);

const byRule = {};
const byRoot = {};
for (const v of [...ladderViolations, ...allowProblems]) {
  const p = parseViolation(v);
  if (!p) continue;
  byRule[p.rule] = (byRule[p.rule] ?? 0) + 1;
  const root = p.rule === "ALLOW" ? "allow-list" : ladderRootOf(p.file, PLATFORM_ON, TOOL_ON);
  byRoot[root] = (byRoot[root] ?? 0) + 1;
}
// Per-root baseline of the platform run (every platform root, zeros included), printed with --platform.
const platformBaseline = () => {
  if (!PLATFORM_ON || !LADDER_ONLY) return "";
  const inScope = (r) => ROOT_FILTER === null || r === ROOT_FILTER || r.startsWith(ROOT_FILTER + "/") || ROOT_FILTER.startsWith(r + "/");
  const count = (r) =>
    ladderViolations.filter((v) => {
      const f = parseViolation(v)?.file ?? "";
      return f === r || f.startsWith(r + "/");
    }).length;
  const rows = PLATFORM_ROOTS.filter(inScope).map((r) => `    ${String(count(r)).padStart(4)}  ${r}`);
  return `  platform baseline:\n${rows.join("\n")}\n`;
};
// Per-root baseline of the tool run (every tool root in scope, zeros included): rule -> count, printed with --tool / --root.
const toolBaseline = () => {
  if (!TOOL_ON || !LADDER_ONLY) return "";
  const inScope = (r) => ROOT_FILTER === null || r === ROOT_FILTER || r.startsWith(ROOT_FILTER + "/") || ROOT_FILTER.startsWith(r + "/");
  const rows = TOOL_ROOTS.filter(inScope).map((r) => {
    const rules = {};
    for (const v of ladderViolations) {
      const pv = parseViolation(v);
      if (pv && (pv.file === r || pv.file.startsWith(r + "/"))) rules[pv.rule] = (rules[pv.rule] ?? 0) + 1;
    }
    const total = Object.values(rules).reduce((a, n) => a + n, 0);
    const detail = Object.keys(rules).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).map((k) => `${k} ${rules[k]}`).join(", ");
    return `    ${String(total).padStart(4)}  ${r}${detail ? `  (${detail})` : ""}`;
  });
  return `  tool baseline (rule -> count):\n${rows.join("\n")}\n`;
};
const fmtCounts = (o) => Object.entries(o).map(([k, n]) => `${k} ${n}`).join(", ") || "none";

if (violations.length) {
  console.error(`\n✗ v3 convention check failed (${violations.length}):\n`);
  for (const v of violations) console.error("  " + v);
  console.error("");
  const ruleOrder = Object.keys(byRule).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  console.error(`  ladder by rule: ${ruleOrder.map((k) => `${k} ${byRule[k]}`).join(", ") || "none"}`);
  console.error(`  ladder by root: ${fmtCounts(byRoot)}`);
  console.error(`  other checks: ${violations.length - ladderViolations.length - allowProblems.length}`);
  console.error(platformBaseline());
  console.error(toolBaseline());
  process.exit(1);
}
const allowCount = Object.keys(LADDER_ALLOW).length;
if (platformBaseline()) console.log(platformBaseline());
if (toolBaseline()) console.log(toolBaseline());
console.log(
  LADDER_ONLY
    ? `✓ v3 kit ladder (${ladderFiles.length} files, ${allowCount} allow entries)`
    : `✓ v3 conventions: Boffmedia (calc / clip-path / clipped focus) + SmartRotom (cross-DS / dynamic classes) + orphan zones (legacy shadcn ratchet) + no legacy primitives in Boffmedia + kit ladder (L1-L12, captions, self-imports, dk-* animations; ${allowCount} allow entries)`,
);
