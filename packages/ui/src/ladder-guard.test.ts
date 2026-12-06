import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
// @ts-expect-error — plain .mjs module without type declarations
import { LADDER_ALLOW, MAX_ALLOW, PLATFORM_ROOTS, TOOL_DEFAULT, TOOL_EXCLUDE, TOOL_ROOTS, checkAllow, scanLadder } from "../../../scripts/lib/v3-ladder.mjs";

type Scan = { violations: string[]; used: Set<string> };
const scan = (path: string, text: string, allow: Record<string, unknown> = {}, platform = false, tool = false): Scan =>
  scanLadder([{ path, text }], allow, { platform, tool }) as Scan;
const has = (s: Scan, id: string) => s.violations.some((v) => v.includes(`  ${id}  `));

const KIT = "packages/ui/src/datakit/X.tsx";
const PRIM = "packages/ui/src/primitives/X.tsx";

describe("scanLadder", () => {
  it("flags a ladder rule with file:line and rule id", () => {
    const { violations } = scan(KIT, '<b className="duration-[140ms]" />');
    expect(violations).toHaveLength(1);
    expect(violations[0]).toContain("X.tsx:1");
    expect(violations[0]).toContain("L1");
  });

  it("skips an allowed (file, rule) pair and records it as used", () => {
    const { violations, used } = scan(KIT, '<b className="duration-[140ms]" />', { [KIT]: { rules: ["L1"], reason: "r" } });
    expect(violations).toHaveLength(0);
    expect(used.has(`${KIT}|L1`)).toBe(true);
  });

  it("flags hand-drawn captions in kit roots but not in primitives", () => {
    const line = '<i className="font-mono text-10 uppercase" />';
    expect(scan(KIT, line).violations.some((v) => v.includes("C1"))).toBe(true);
    expect(scan(PRIM, line).violations.some((v) => v.includes("C1"))).toBe(false);
  });

  it("flags a self-import under packages/ui/src and ignores comment lines", () => {
    const imp = 'import { cn } from "@boffmedia/ui";';
    expect(scan("packages/ui/src/messages/x.ts", imp).violations.some((v) => v.includes("I1"))).toBe(true);
    expect(scan(KIT, `// ${imp}`).violations).toHaveLength(0);
    expect(scan(KIT, ` * ${imp}`).violations).toHaveLength(0);
  });

  it("flags web-only dk-* animations", () => {
    expect(scan(KIT, '<i className="animate-[dk-pulse_1s]" />').violations.some((v) => v.includes("A1"))).toBe(true);
  });

  it("flags arbitrary z-[N] but not z-local-N", () => {
    expect(scan(KIT, '<i className="z-[1]" />').violations.some((v) => v.includes("L11"))).toBe(true);
    expect(scan(KIT, '<i className="z-local-1" />').violations).toHaveLength(0);
  });

  it("flags legacy aliases", () => {
    expect(scan(KIT, '<i className="text-signal" />').violations.some((v) => v.includes("L12"))).toBe(true);
  });

  it("L12 catches every signal colour form, not just text-signal", () => {
    for (const bad of ["text-signal", "bg-signal", "border-signal", "border-l-signal", "border-t-signal", "ring-signal", "md:border-r-signal", "from-signal"]) {
      expect(has(scan(PLAT, `<i className="${bad}" />`, {}, true), "L12"), bad).toBe(true);
    }
    for (const ok of ["border-l-info", "text-info", "bg-signaling", "border-l-ok"]) {
      expect(has(scan(PLAT, `<i className="${ok}" />`, {}, true), "L12"), ok).toBe(false);
    }
  });

  it("scans the platform roots by default (PLATFORM_DEFAULT is on)", () => {
    const r = scanLadder([{ path: PLAT, text: '<i className="border-l-signal" />' }], {}) as Scan;
    expect(has(r, "L12")).toBe(true);
  });

  it("P1 flags a cut rung without its base class, in kit roots only", () => {
    for (const bad of ["seal-4", "chamfer-8", "corner-12", "slant-4"]) {
      expect(scan(KIT, `<i className="grid ${bad}" />`).violations.some((v) => v.includes("P1")), bad).toBe(true);
    }
    expect(scan(PRIM, '<i className="seal-4" />').violations.some((v) => v.includes("P1"))).toBe(false);
  });

  it("P1 accepts a rung that sits with its base class", () => {
    for (const ok of ["cut-seal seal-4", "cut-seal cut-seal-edge seal-8", "cut-tag chamfer-8", "cut-frame cut-frame-tag chamfer-8", "cut-corner corner-12", "cut-bl cut-edge-bl corner-12", "cut slant-4", "cut-slant-l slant-8"]) {
      expect(scan(KIT, `<i className="${ok}" />`).violations, ok).toHaveLength(0);
    }
  });

  it("never scans test files or paths outside the roots", () => {
    expect(scan("packages/ui/src/datakit/x.test.ts", "z-[1]").violations).toHaveLength(0);
    expect(scan("apps/web/src/app/page.tsx", "z-[1]").violations).toHaveLength(0);
  });
});

describe("checkAllow", () => {
  it("reports stale entries, empty reasons and cap breaches", () => {
    const allow = { "a.tsx": { rules: ["L1", "L7"], reason: "" } };
    const out: string[] = checkAllow(allow, new Set(["a.tsx|L1"]));
    expect(out.some((v) => v.includes("no reason"))).toBe(true);
    expect(out.some((v) => v.includes("stale") && v.includes("L7"))).toBe(true);
    expect(out.some((v) => v.includes("stale") && v.includes("L1"))).toBe(false);
    const many = Object.fromEntries(Array.from({ length: MAX_ALLOW + 1 }, (_, i) => [`f${i}.tsx`, { rules: [], reason: "r" }]));
    expect(checkAllow(many, new Set()).some((v: string) => v.includes("cap"))).toBe(true);
  });

  it("keeps the installed allow-list within the cap, each entry with a reason", () => {
    const entries = Object.values(LADDER_ALLOW) as { reason: string }[];
    expect(entries.length).toBeLessThanOrEqual(MAX_ALLOW);
    for (const e of entries) expect(e.reason.trim().length).toBeGreaterThan(0);
  });
});

const PLAT = "apps/web/src/components/boffmedia/ui/events/X.tsx";
const PLAT_APP = "apps/web/src/app/(boffmedia)/torneos/[slug]/_components/X.tsx";

describe("L13 text-8 / text-9", () => {
  it("flags text-8 and text-9 (also with a leading modifier), not text-80 or text-10", () => {
    for (const bad of ["text-8", "text-9", "text-9/none", "md:text-8"]) expect(has(scan(KIT, `<i className="${bad}" />`), "L13"), bad).toBe(true);
    for (const ok of ["text-10", "text-80", "text-98", "text-[9px]"]) expect(has(scan(KIT, `<i className="${ok}" />`), "L13"), ok).toBe(false);
  });
  it("applies to primitives too, and an allow entry excuses it", () => {
    expect(has(scan(PRIM, '<i className="text-9" />'), "L13")).toBe(true);
    const { violations, used } = scan(KIT, '<i className="text-9" />', { [KIT]: { rules: ["L13"], reason: "r" } });
    expect(violations).toHaveLength(0);
    expect(used.has(`${KIT}|L13`)).toBe(true);
  });
});

describe("L6 text size words", () => {
  it("flags text-base and the other size words, not the text-base-deep colour token", () => {
    for (const bad of ["text-base", "text-sm", "md:text-xl", "text-base/none"]) expect(has(scan(KIT, `<i className="${bad}" />`), "L6"), bad).toBe(true);
    for (const ok of ["text-base-deep", "text-base-2", "text-13"]) expect(has(scan(KIT, `<i className="${ok}" />`), "L6"), ok).toBe(false);
  });
});

describe("L8 legacy status colours", () => {
  it("flags text|bg|border-danger|success|warning, not the ok / warn / bad tokens", () => {
    for (const bad of ["text-danger", "bg-success", "border-warning", "text-success", "bg-danger"]) expect(has(scan(KIT, `<i className="${bad}" />`), "L8"), bad).toBe(true);
    for (const ok of ["text-bad", "bg-ok", "border-warn", "text-bad-text", "text-successor"]) expect(has(scan(KIT, `<i className="${ok}" />`), "L8"), ok).toBe(false);
  });
});

describe("A2 role=button", () => {
  it("flags a literal and a conditional role=button", () => {
    expect(has(scan(KIT, '<div role="button" onClick={f} />'), "A2")).toBe(true);
    expect(has(scan(KIT, "<div role='button' />"), "A2")).toBe(true);
    expect(has(scan(KIT, "<div role={onClick ? 'button' : undefined} />"), "A2")).toBe(true);
    expect(has(scan(KIT, '<div role={x ? "button" : undefined} />'), "A2")).toBe(true);
  });
  it("accepts other roles and a real button; primitives are exempt", () => {
    expect(has(scan(KIT, '<div role="tab" /><button type="button" />'), "A2")).toBe(false);
    expect(has(scan(PRIM, '<div role="button" />'), "A2")).toBe(false);
  });
  it("applies to platform roots only when the platform scan is on", () => {
    expect(has(scan(PLAT, '<div role="button" />', {}, true), "A2")).toBe(true);
    expect(has(scan(PLAT, '<div role="button" />', {}, false), "A2")).toBe(false);
  });
});

describe("A3 raw <table>", () => {
  it("flags a raw table in a platform root, with or without attributes", () => {
    expect(has(scan(PLAT, "<table>", {}, true), "A3")).toBe(true);
    expect(has(scan(PLAT_APP, '<table className="x">', {}, true), "A3")).toBe(true);
  });
  it("does not flag Table / DkTable, a tablet, a comment line, or a kit root", () => {
    expect(has(scan(PLAT, "<Table rows={r} /><DkTable /><tablet />", {}, true), "A3")).toBe(false);
    expect(has(scan(PLAT, "// <table> is banned here", {}, true), "A3")).toBe(false);
    expect(has(scan(PLAT, " * <table> is banned here", {}, true), "A3")).toBe(false);
    expect(has(scan(KIT, "<table>", {}, true), "A3")).toBe(false);
  });
  it("an allow entry excuses it", () => {
    const f = "apps/web/src/components/boffmedia/ui/tournaments/TnCrosstable.tsx";
    expect(scan(f, "<table>", { [f]: { rules: ["A3"], reason: "matrix" } }, true).violations).toHaveLength(0);
  });
});

describe("platform scope", () => {
  it("is off by default: platform paths get no rules, kit paths still do", () => {
    expect(scan(PLAT, '<i className="duration-[140ms] text-9" />').violations).toHaveLength(0);
    expect(scan(PLAT, '<i className="duration-[140ms]" />', {}, true).violations).toHaveLength(1);
    expect(scan(KIT, '<i className="duration-[140ms]" />', {}, true).violations).toHaveLength(1);
  });
  it("platform roots get the ladder, caption and cut rules", () => {
    expect(has(scan(PLAT, '<i className="font-mono uppercase text-10" />', {}, true), "C1")).toBe(true);
    expect(has(scan(PLAT, '<i className="seal-4" />', {}, true), "P1")).toBe(true);
    expect(has(scan(PLAT_APP, '<i className="z-[3]" />', {}, true), "L11")).toBe(true);
  });
  it("PLATFORM_ROOTS never contains the tools, the showcase or SmartRotom", () => {
    const roots = PLATFORM_ROOTS as string[];
    expect(roots.length).toBeGreaterThan(30);
    for (const r of roots) {
      expect(r).not.toContain("(herramientas)");
      expect(r).not.toContain("styles");
      expect(r).not.toContain("smartrotom");
    }
    expect(roots).toContain("apps/web/src/app/(boffmedia)/error.tsx");
    expect(roots).toContain("apps/web/src/app/(boffmedia)/(eventos)");
  });
});

describe("tool roots", () => {
  const POKE = "packages/tools/pokemon/src/x.tsx";
  const MC = "packages/tools/minecraft/src/x.tsx";
  const MH = "packages/tools/mhwilds/src/x.tsx";
  const ROUTE = "apps/web/src/app/(boffmedia)/(herramientas)/pokemon/x.tsx";

  it("is on by default (TOOL_DEFAULT) and still opt-out per scan", () => {
    expect(TOOL_DEFAULT).toBe(true);
    expect(scan(POKE, '<i className="text-9" />').violations).toHaveLength(0);
    expect((scanLadder([{ path: POKE, text: '<i className="text-9" />' }], {}) as Scan).violations.length).toBeGreaterThan(0);
  });
  it("text-9 in a pokemon package file -> L13", () => {
    expect(has(scan(POKE, '<i className="text-9" />', {}, false, true), "L13")).toBe(true);
  });
  it("role=button in a minecraft package file -> A2", () => {
    expect(has(scan(MC, '<div role="button" />', {}, false, true), "A2")).toBe(true);
  });
  it("<table in a mhwilds package file -> A3", () => {
    expect(has(scan(MH, "<table>", {}, false, true), "A3")).toBe(true);
    expect(has(scan(MH, "<DkTable /><Table />", {}, false, true), "A3")).toBe(false);
  });
  it("kit rules apply too: C1 caption and P1 rung without base class", () => {
    expect(has(scan(POKE, '<i className="font-mono uppercase text-10" />', {}, false, true), "C1")).toBe(true);
    expect(has(scan(POKE, '<i className="chamfer-8" />', {}, false, true), "P1")).toBe(true);
  });
  it("the wholly frozen engine folders get no rules", () => {
    for (const root of TOOL_EXCLUDE as string[]) {
      expect(scan(`${root}/x.tsx`, '<i className="text-9 z-[3]" /><table>', {}, true, true).violations, root).toHaveLength(0);
    }
    expect(scan("packages/tools/minecraft/src/engine/x.tsx", '<i className="text-9" />', {}, false, true).violations).toHaveLength(0);
    expect(scan("packages/tools/battlesim/src/engine/deep/x.tsx", '<i className="text-9" />', {}, false, true).violations).toHaveLength(0);
  });
  it("a (herramientas) route path gets the ladder rules, other (boffmedia) routes do not", () => {
    expect(has(scan(ROUTE, '<i className="duration-[140ms]" />', {}, false, true), "L1")).toBe(true);
    expect(scan(ROUTE, '<i className="duration-[140ms]" />').violations).toHaveLength(0);
    expect(scan("apps/web/src/app/(boffmedia)/(herramientas)/layout.tsx", '<i className="text-9" />', {}, false, true).violations).toHaveLength(0);
  });
  it("the not-found file root and the web specimen folders are tool roots", () => {
    expect(has(scan("apps/web/src/app/(boffmedia)/(herramientas)/not-found.tsx", '<i className="text-9" />', {}, false, true), "L13")).toBe(true);
    expect(has(scan("apps/web/src/components/boffmedia/ui/mh-db/X.tsx", '<i className="text-9" />', {}, false, true), "L13")).toBe(true);
  });
  it("ui/tools stays a ladder root without A3, with or without the tool scan", () => {
    const f = "apps/web/src/components/boffmedia/ui/tools/X.tsx";
    expect(has(scan(f, "<table>", {}, false, true), "A3")).toBe(false);
    expect(has(scan(f, '<i className="duration-[140ms]" />'), "L1")).toBe(true);
  });
  it("an allow entry excuses a frozen tool file and is recorded as used", () => {
    const f = "packages/tools/battlesim/src/components/BattleCanvas.tsx";
    const r = scan(f, '<i className="z-[130]" />', { [f]: { rules: ["L11"], reason: "frozen" } }, false, true);
    expect(r.violations).toHaveLength(0);
    expect(r.used.has(`${f}|L11`)).toBe(true);
  });
  it("TOOL_ROOTS lists the packages, the specimens and the routes, never smartrotom or the showcase", () => {
    const roots = TOOL_ROOTS as string[];
    expect(roots).toContain("packages/tools/pokemon/src");
    expect(roots).toContain("apps/web/src/app/(boffmedia)/(herramientas)/not-found.tsx");
    for (const r of roots) {
      expect(r).not.toContain("smartrotom");
      expect(r).not.toContain("styles");
    }
  });
});

describe("CLI --root on Windows-hostile paths", () => {
  const repo = fileURLToPath(new URL("../../../", import.meta.url));
  const run = (...args: string[]) =>
    execFileSync(process.execPath, ["scripts/check-v3-conventions.mjs", ...args], { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

  it("a file root scans exactly one file (parentheses in the path)", () => {
    expect(run("--platform", "--root", "apps/web/src/app/(boffmedia)/layout.tsx")).toContain("(1 files");
  });
  it("a dynamic-route file with [brackets] and (parentheses) is found", () => {
    expect(run("--root", "apps/web/src/app/(boffmedia)/torneos/[slug]/page.tsx")).toContain("(1 files");
  });
  it("a folder with parentheses lists its files", () => {
    expect(run("--platform", "--root", "apps/web/src/app/(boffmedia)/(politicas)")).toMatch(/\(\d+ files/);
    expect(run("--platform", "--root", "apps/web/src/app/(boffmedia)/(politicas)")).not.toContain("(0 files");
  });
  it("a --root under a tool root turns the tool rules on and prints the per-root baseline", () => {
    // The tool folders carry violations until phase 4 ends, so the run may exit 1: read stdout and stderr either way.
    let out: string;
    try {
      out = run("--root", "packages/tools/hytale/src");
    } catch (e) {
      const err = e as { stdout?: string; stderr?: string };
      out = `${err.stdout ?? ""}${err.stderr ?? ""}`;
    }
    expect(out).toContain("tool baseline");
    expect(out).toContain("packages/tools/hytale/src");
  });
});
