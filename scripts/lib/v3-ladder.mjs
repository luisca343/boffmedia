// Pure ladder rules for the Boffmedia kit (no fs, no git). Used by
// scripts/check-v3-conventions.mjs and by packages/ui/src/ladder-guard.test.ts.
//
// Rule ids:
//   L1-L13  the kit's size / motion / z / tone ladders (every kit root, primitives included)
//           L13 = text-8 / text-9, below the caption floor (CAPTION is 10px)
//   C1      hand-drawn caption (font-mono + uppercase + text-8..11)         KIT_ROOTS only
//   P1      a seal-N / chamfer-N / corner-N / slant-N rung on a line without its cut-* base class (KIT_ROOTS only)
//   I1      self-import of @boffmedia/ui inside packages/ui/src             UI_ROOT
//   A1      web-only dk-* animation inside packages/ui/src                  UI_ROOT
//   A2      role="button" on a non-button                                    KIT_ROOTS + PLATFORM_ROOTS (not primitives)
//   A3      raw <table>                                                      PLATFORM_ROOTS + TOOL_ROOTS
// The platform roots (PLATFORM_ROOTS) are scanned only when `platform` is on: `--platform` or a
// `--root` under one of them on the CLI. PLATFORM_DEFAULT flips the default run once every group is done.
// The tool roots (TOOL_ROOTS: packages/tools/*/src, the tool specimens and the (herramientas) routes) get the
// whole set (L1-L13, C1, P1, A2, A3). They are scanned only when `tool` is on: `--tool` or a `--root` under one of
// them on the CLI. TOOL_DEFAULT flips the default run once phase 4 is done. TOOL_EXCLUDE lists wholly frozen
// engine folders that are never scanned (a root boundary, not an allow entry).
// Comment lines are skipped (they quote the old values). *.test.ts(x) files are never scanned.

export const MAX_ALLOW = 16;

export const LADDER_RULES = [
  { id: "L1", re: /duration-\[\d+m?s\]/, msg: "duration-[Nms] — use duration-fast|med|slow" },
  { id: "L2", re: /\[--cut(?:-tag|-lg|-e)?:/, msg: "[--cut…:] size literal — use a chamfer-N / corner-N / slant-N / seal-N rung" },
  { id: "L3", re: /(?:disabled|aria-disabled|data-\[disabled\]):opacity-(?!disabled)/, msg: "disabled opacity other than opacity-disabled" },
  { id: "L4", re: /opacity-\[0\.4\d*\]/, msg: "opacity-[0.4x] — use opacity-disabled" },
  { id: "L5", re: /\bh-\[(?:2\.125|2\.375|2\.8125|3\.125|1\.9375)rem\]/, msg: "off-ladder control height — use h-control-sm|md|lg" },
  { id: "L6", re: /\btext-(?:xs|sm|base|lg|xl|2xl|3xl)(?![\w-])/, msg: "text-xs|sm|base|lg|xl… — use the text-N scale" },
  { id: "L7", re: /\bz-\d+\b/, msg: "numeric z-N — use the named z layers" },
  { id: "L8", re: /\b(?:text|bg|border)-(?:danger|success|warning)\b/, msg: "legacy status colour — use ok|warn|bad" },
  { id: "L9", re: /animate-\[k-/, msg: "animate-[k-…] — use the bm-* animation tokens" },
  // The PROP, not a local: `"aria-label": ariaLabel` destructures to a variable of that name, which is fine.
  { id: "L10", re: /(?<![\w"-])ariaLabel\??\s*[:=]/, msg: "ariaLabel prop — use aria-label" },
  { id: "L11", re: /\bz-\[\d+\]/, msg: "arbitrary z-[N] — use a named layer, or z-local-N inside an isolated box" },
  {
    id: "L12",
    re: /\b(?:text|bg|border(?:-[lrtbxy])?|ring|fill|stroke|outline|divide|from|to|via)-signal\b|var\(--(?:info|warn)-soft\)|\bmono-label\b/,
    msg: "legacy alias or web-only class — use *-info (text-info, border-l-info) / bg-info-soft / CAPTION_11",
  },
  { id: "L13", re: /\btext-(?:8|9)\b/, msg: "text-8|9 is below the caption floor — use CAPTION (10px)" },
];

/** Accessibility rules: kit roots (not primitives) and, when on, the platform roots. */
export const A11Y_RULES = [
  {
    id: "A2",
    re: /\brole=(?:["']button["']|\{[^}]*["']button["'])/,
    msg: "role=button on a non-button — use a real <button>/<Link> or CARD_HIT",
  },
];

/** Platform-only rules. */
export const PLATFORM_RULES = [{ id: "A3", re: /<table\b/, msg: "raw <table> — use Table or DkTable" }];

export const KIT_RULES = [
  {
    id: "C1",
    re: /(?=.*\bfont-mono\b)(?=.*\buppercase\b)(?=.*\btext-(?:8|9|10|11)\b)/,
    msg: "hand-drawn caption — use CAPTION / CAPTION_11",
  },
  // A rung only sets --cut*; the clip comes from the base class, so a rung alone renders a plain box.
  // Same-line check: a base class split onto another cn() argument line would need an allow entry.
  {
    id: "P1",
    re: /^(?!.*\bcut-(?:frame-)?seal\b)(?=.*\bseal-\d+\b).*$/,
    msg: "seal-N without cut-seal — the rung only sets --cut, add the base class",
  },
  {
    id: "P1",
    re: /^(?!.*(?:\bcut-(?:frame-)?tag\b|\bcut-tag-edge\b))(?=.*\bchamfer-\d+\b).*$/,
    msg: "chamfer-N without cut-tag / cut-frame-tag — the rung only sets --cut-tag, add the base class",
  },
  {
    id: "P1",
    re: /^(?!.*(?:\bcut-(?:frame-)?corner\b|\bcut-corner-edge\b|\bcut-bl\b))(?=.*\bcorner-\d+\b).*$/,
    msg: "corner-N without cut-corner / cut-bl — the rung only sets --cut-lg, add the base class",
  },
  {
    id: "P1",
    re: /^(?!.*(?:(?:^|[\s"'`])cut(?:[\s"'`]|$)|\bcut-frame\b|\bcut-(?:frame-)?[a-z-]*slant))(?=.*\bslant-\d+\b).*$/,
    msg: "slant-N without cut / cut-slant-* — the rung only sets --cut, add the base class",
  },
];

export const UI_RULES = [
  { id: "I1", re: /from\s+["']@boffmedia\/ui/, msg: "self-import inside @boffmedia/ui — import relatively" },
  { id: "A1", re: /animate-\[dk-|\bdk-(?:pulse|toastin)\b/, msg: "web-only dk-* animation — use the bm-* keyframes in base.css" },
];

export const LADDER_ROOTS = [
  "packages/ui/src/primitives",
  "packages/ui/src/datakit",
  "packages/ui/src/giveaways",
  "packages/ui/src/catalog",
  "packages/ui/src/tools",
  "packages/ui/src/changelog",
  "packages/ui/src/markdown",
  "apps/web/src/components/boffmedia/ui/catalog",
  "apps/web/src/components/boffmedia/ui/tools",
];
export const KIT_ROOTS = LADDER_ROOTS.filter((r) => r !== "packages/ui/src/primitives");
export const UI_ROOT = "packages/ui/src";

const BM_APP = "apps/web/src/app/(boffmedia)";
/**
 * The platform (community, events, tournaments, profile, landing, admin...). Folders and single files.
 * NEVER `(herramientas)` (phase 4), `styles` (the showcase) or `smartrotom`.
 */
export const PLATFORM_ROOTS = [
  ...["auth", "calendar", "community", "events", "keys", "landing", "layout", "legal", "navigation", "profile", "tournaments"].map(
    (d) => `apps/web/src/components/boffmedia/ui/${d}`,
  ),
  ...[
    "(eventos)",
    "torneos",
    "community",
    "foro",
    "perfil",
    "u",
    "clasificacion",
    "logros",
    "calendario",
    "admin",
    "entrar",
    "recuperar",
    "restablecer",
    "verificar-email",
    "changelog",
    "contacto",
    "app",
    "(politicas)",
    "_components",
  ].map((d) => `${BM_APP}/${d}`),
  ...["error.tsx", "layout.tsx", "page.tsx"].map((f) => `${BM_APP}/${f}`),
];

/** Default for the `platform` option: the platform roots are clean, so the plain run scans them. */
export const PLATFORM_DEFAULT = true;

const HERR = `${BM_APP}/(herramientas)`;
/**
 * The tools (phase 4): the tool packages, the web specimens of the MH and Mewgenics skins and the
 * (herramientas) routes. Folders and single files. ui/tools stays a LADDER root (no A3 there).
 */
export const TOOL_ROOTS = [
  ...["kit", "pokemon", "battlesim", "mhwilds", "minecraft", "mewgenics", "misc", "hytale"].map((d) => `packages/tools/${d}/src`),
  ...["mh-bestiary", "mh-db", "mh-shell", "mewgenics"].map((d) => `apps/web/src/components/boffmedia/ui/${d}`),
  ...["_components", "herramientas", "pokemon", "mhwilds", "minecraft", "hytale", "otros"].map((d) => `${HERR}/${d}`),
  `${HERR}/not-found.tsx`,
];

/** Wholly frozen engine folders under the tool roots: never scanned. */
export const TOOL_EXCLUDE = ["packages/tools/battlesim/src/engine", "packages/tools/minecraft/src/engine", "packages/tools/hytale/src/worldgen"];

/** Default for the `tool` option: the tool folders are part of the plain run. */
export const TOOL_DEFAULT = true;

/** Allow-list: one entry per file, with the rules it is excused from and a one-line reason. */
export const LADDER_ALLOW = {
  "apps/web/src/app/(boffmedia)/admin/_sections/desktop-releases-admin.tsx": {
    rules: ["C1"],
    reason: "The file input's `file:` caption (file:font-mono file:uppercase file:text-10) styles the native button via a variant; CAPTION cannot be applied to a pseudo-element.",
  },
  "packages/ui/src/giveaways/SrtReelStage.tsx": {
    rules: ["L7"],
    reason: "Draw-stage stacking: edge veils z-30 and the pointer z-40 over the moving reel z-20 are part of the stage; stage files stay byte-identical in phase 2.",
  },
  "packages/ui/src/giveaways/SrtPreviews.tsx": {
    rules: ["L7"],
    reason: "The static reel preview reuses the stage's z-30/z-40 veil and pointer so it matches the live reel frame for frame.",
  },
  "packages/ui/src/giveaways/SrtReelCard.tsx": {
    rules: ["L1", "L7", "C1"],
    reason: "Reel tick highlight: the 120ms transition and z-10 lift are timed to the reel step; the 'Ganador' tag uses tracking-spread on purpose.",
  },
  "packages/ui/src/giveaways/SrtSpotlightStage.tsx": {
    rules: ["L1"],
    reason: "Spotlight tick highlight at 120ms is coupled to the spotlight cadence (useSrtSpotlight).",
  },
  "packages/ui/src/giveaways/SrtDraw.tsx": {
    rules: ["C1", "L13"],
    reason: "Strip segment labels are 9px so names fit segments whose width is proportional to tickets; draw-stage internals stay frozen.",
  },
  "packages/ui/src/tools/GameLogo.tsx": {
    rules: ["L2", "L5"],
    reason: "Game logo seals (6/9px, 1.5-2px stroke) and the 34px small logo are signature art.",
  },
  "apps/web/src/components/boffmedia/ui/tournaments/TnCrosstable.tsx": {
    rules: ["A3"],
    reason: "A crosstable is a matrix with sticky row and column heads; Table and DkTable model records.",
  },
  "apps/web/src/components/boffmedia/ui/landing/travesia-fx.tsx": {
    rules: ["L1", "L7", "L11"],
    reason: "Frozen scroll FX: fixed progress z-[640], flash z-[9999] and tuned durations stay as designed.",
  },
  "packages/tools/battlesim/src/components/BattleCanvas.tsx": {
    rules: ["L7", "L11", "C1"],
    reason: "Frozen battle canvas drawing: stage stacking (z-[130], z-[120], -z-10) and the intro caption are part of the battle drawing.",
  },
  "packages/tools/battlesim/src/components/PokemonImage.tsx": {
    rules: ["L7", "L12"],
    reason: "Frozen sprite stack: z-0/z-50 by side and the bg-signal shadow ellipse are drawing.",
  },
  "packages/tools/battlesim/src/components/FieldLayer.tsx": {
    rules: ["L7"],
    reason: "Frozen field layer: base z-0 sits under the sprites.",
  },
  "packages/tools/battlesim/src/components/replay/Game.tsx": {
    rules: ["L1", "C1"],
    reason: "Frozen replay glue: the 140ms replay tab caption lives in the frozen file.",
  },
  "packages/tools/pokemon/src/vgc/tracker-core/context/TrackerSyncContext.tsx": {
    rules: ["L11", "C1"],
    reason: "Frozen sync context: ClaimAnonymousDialog (z-[90], captions) lives inside the frozen provider.",
  },
  "packages/tools/mewgenics/src/codex/MewBrowse.tsx": {
    rules: ["A3"],
    reason: "The rows view is the board's ledger paper: DkTable brings its own head, borders and hover.",
  },
  "packages/tools/mewgenics/src/cat/MewCat.tsx": {
    rules: ["L6"],
    reason: "Frozen cat compositor: the error line text-xs sits inside the compositor.",
  },
};

const IS_COMMENT = /^\s*(?:\/\/|\/\*|\*)/;
const IS_TEST = /\.test\.tsx?$/;
const SCANNED = /\.tsx?$/;
// Generated data (hytale's base64 profiles are single lines of ~1 MB) is never class code, and the unanchored C1
// lookaheads are quadratic on such a line: *.generated.ts is skipped, and so is any line longer than MAX_LINE.
const IS_GENERATED = /\.generated\.tsx?$/;
const MAX_LINE = 4000;

const under = (path, root) => path === root || path.startsWith(root + "/");
const norm = (p) => p.replace(/\\/g, "/");

const inPlatformRoot = (p) => PLATFORM_ROOTS.some((r) => under(p, r));
const inToolRoot = (p) => TOOL_ROOTS.some((r) => under(p, r)) && !TOOL_EXCLUDE.some((r) => under(p, r));

/** Which ladder root a path belongs to (for per-root counts); "packages/ui/src (other)" for UI_ROOT-only files. */
export function ladderRootOf(path, platform = PLATFORM_DEFAULT, tool = TOOL_DEFAULT) {
  const p = norm(path);
  const roots = [...LADDER_ROOTS, ...(platform ? PLATFORM_ROOTS : []), ...(tool ? TOOL_ROOTS : [])];
  return roots.find((r) => under(p, r)) ?? (under(p, UI_ROOT) ? `${UI_ROOT} (other)` : p);
}

/** The rules that apply to a path, in report order. `platform` adds the platform roots, `tool` the tool roots. */
export function rulesFor(path, platform = PLATFORM_DEFAULT, tool = TOOL_DEFAULT) {
  const p = norm(path);
  const plat = (platform && inPlatformRoot(p)) || (tool && inToolRoot(p));
  const rules = [];
  if (plat || LADDER_ROOTS.some((r) => under(p, r))) rules.push(...LADDER_RULES);
  const kit = plat || KIT_ROOTS.some((r) => under(p, r));
  if (kit) rules.push(...KIT_RULES, ...A11Y_RULES);
  if (plat) rules.push(...PLATFORM_RULES);
  if (under(p, UI_ROOT)) rules.push(...UI_RULES);
  return rules;
}

/**
 * Scan { path, text } files. Returns violation strings `file:line  ID  message`
 * and the set of allow entries that suppressed something (`file|RULE`).
 */
export function scanLadder(files, allow = LADDER_ALLOW, { platform = PLATFORM_DEFAULT, tool = TOOL_DEFAULT } = {}) {
  const violations = [];
  const used = new Set();
  for (const f of files) {
    const path = norm(f.path);
    if (!SCANNED.test(path) || IS_TEST.test(path) || IS_GENERATED.test(path)) continue;
    const rules = rulesFor(path, platform, tool);
    if (!rules.length) continue;
    const allowed = new Set(allow[path]?.rules ?? []);
    f.text.split("\n").forEach((line, i) => {
      if (IS_COMMENT.test(line) || line.length > MAX_LINE) return;
      for (const r of rules) {
        if (!r.re.test(line)) continue;
        if (allowed.has(r.id)) {
          used.add(`${path}|${r.id}`);
          continue;
        }
        violations.push(`${path}:${i + 1}  ${r.id}  ${r.msg}`);
      }
    });
  }
  return { violations, used };
}

/**
 * Self-checks on the allow-list: size cap, empty reasons, stale entries.
 * Only run the stale check when every allowed file was part of the scan.
 */
export function checkAllow(allow, used, { checkStale = true } = {}) {
  const out = [];
  const entries = Object.entries(allow);
  if (entries.length > MAX_ALLOW) {
    out.push(`scripts/lib/v3-ladder.mjs  ALLOW  ${entries.length} allow entries exceed the cap of ${MAX_ALLOW} — fix the code instead of widening the list`);
  }
  for (const [file, e] of entries) {
    if (!e.reason || !e.reason.trim()) out.push(`${file}  ALLOW  allow entry has no reason`);
    if (!checkStale) continue;
    for (const rule of e.rules ?? []) {
      if (!used.has(`${file}|${rule}`)) out.push(`${file}  ALLOW  stale allow entry ${rule} — remove it`);
    }
  }
  return out;
}

/** Parse a violation string produced by scanLadder. */
export function parseViolation(v) {
  const m = v.match(/^(.+?):(\d+)  (\S+)  /);
  return m ? { file: m[1], line: Number(m[2]), rule: m[3] } : null;
}
