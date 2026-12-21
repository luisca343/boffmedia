import { describe, expect, it } from "vitest";
import type { ModFile } from "@boffmedia/ui";

import {
  baseName,
  countByType,
  filterHits,
  isAddableFile,
  loaderName,
  localFileType,
  matchesSide,
  packProjectsOf,
  relativeAge,
  sideKind,
  undoPaths,
  updateTarget,
} from "./browseModel";

const file = (fileId: string, releaseType: ModFile["releaseType"] = "release"): ModFile => ({
  platform: "modrinth",
  fileId,
  displayName: fileId,
  fileName: `${fileId}.jar`,
  fileSize: 1,
  gameVersions: [],
  releaseType,
  datePublished: "2026-01-01T00:00:00Z",
  sha512: null,
  downloadable: true,
  loaders: [],
  dependencies: [],
});

const hit = (projectId: string, clientSide?: string, serverSide?: string) =>
  ({ platform: "modrinth", projectId, slug: projectId, name: projectId, summary: "", downloads: 0, categories: [], clientSide, serverSide }) as never;

describe("countByType", () => {
  it("counts by instance folder and ignores the rest", () => {
    expect(
      countByType([
        { path: "mods/a.jar" },
        { path: "mods/b.jar" },
        { path: "shaderpacks/s.zip" },
        { path: "config/x.toml" },
        { path: "Mods\\c.jar" },
      ]),
    ).toEqual({ mod: 3, shader: 1, resourcepack: 0, datapack: 0 });
  });
});

describe("packProjectsOf", () => {
  it("keeps only Modrinth files, keyed by project", () => {
    const map = packProjectsOf([
      { path: "mods/a.jar", source: { kind: "modrinth", projectId: "A", versionId: "v1" } },
      { path: "mods/b.jar", source: { kind: "curseforge", projectId: 1 } },
      { path: "mods/c.jar", source: { kind: "override", blobSha512: "x" } },
    ]);
    expect([...map.keys()]).toEqual(["A"]);
    expect(map.get("A")?.versionId).toBe("v1");
  });
});

describe("updateTarget", () => {
  it("offers the newest stable file when the pack is behind", () => {
    const files = [file("v3"), file("v2"), file("v1")];
    expect(updateTarget(files, "v1")?.fileId).toBe("v3");
  });
  it("offers nothing when the pack already has the best file", () => {
    expect(updateTarget([file("v3"), file("v2")], "v3")).toBeNull();
  });
  it("does not downgrade a player who picked a newer beta", () => {
    const files = [file("b4", "beta"), file("v3"), file("v2")];
    expect(updateTarget(files, "b4")).toBeNull();
  });
  it("offers the update when the installed version is not in the list at all", () => {
    expect(updateTarget([file("v3")], "ancient")?.fileId).toBe("v3");
  });
  it("falls back to the newest file when there is no stable one", () => {
    expect(updateTarget([file("b2", "beta"), file("b1", "beta")], "b0")?.fileId).toBe("b2");
  });
  it("offers nothing when there are no files", () => {
    expect(updateTarget([], "v1")).toBeNull();
  });
});

describe("sides", () => {
  it("filters by != unsupported", () => {
    const clientOnly = hit("a", "required", "unsupported");
    const serverOnly = hit("b", "unsupported", "required");
    const both = hit("c", "optional", "required");
    expect(matchesSide(clientOnly, "client")).toBe(true);
    expect(matchesSide(clientOnly, "server")).toBe(false);
    expect(matchesSide(serverOnly, "server")).toBe(true);
    expect(matchesSide(serverOnly, "client")).toBe(false);
    expect(matchesSide(both, "client") && matchesSide(both, "server")).toBe(true);
    expect(matchesSide(clientOnly, "any")).toBe(true);
  });
  it("names the side, and stays silent when unknown", () => {
    expect(sideKind(hit("a", "required", "unsupported"))).toBe("client");
    expect(sideKind(hit("a", "unsupported", "required"))).toBe("server");
    expect(sideKind(hit("a", "optional", "optional"))).toBe("both");
    expect(sideKind(hit("a", "unknown", "required"))).toBeNull();
    expect(sideKind(hit("a"))).toBeNull();
  });
});

describe("filterHits", () => {
  const hits = [hit("A"), hit("B"), hit("C", "unsupported", "required")];
  it("hides what the pack has and counts it", () => {
    const r = filterHits(hits, { hideMine: true, inPack: new Set(["A"]), session: new Set(), side: "any" });
    expect(r.shown.map((h) => h.projectId)).toEqual(["B", "C"]);
    expect(r.hidden).toBe(1);
  });
  it("keeps projects added this visit on screen", () => {
    const r = filterHits(hits, { hideMine: true, inPack: new Set(["A"]), session: new Set(["A"]), side: "any" });
    expect(r.shown.map((h) => h.projectId)).toContain("A");
    expect(r.hidden).toBe(0);
  });
  it("shows everything with the switch off", () => {
    const r = filterHits(hits, { hideMine: false, inPack: new Set(["A"]), session: new Set(), side: "any" });
    expect(r.shown).toHaveLength(3);
  });
  it("applies the side filter without counting it as hidden", () => {
    const r = filterHits(hits, { hideMine: false, inPack: new Set(), session: new Set(), side: "client" });
    expect(r.shown.map((h) => h.projectId)).toEqual(["A", "B"]);
    expect(r.hidden).toBe(0);
  });
});

describe("relativeAge", () => {
  const now = Date.parse("2026-12-21T12:00:00Z");
  const ago = (days: number) => new Date(now - days * 86_400_000).toISOString();
  it("buckets days, weeks, months and years", () => {
    expect(relativeAge(ago(0.2), now)).toEqual({ unit: "today", n: 0 });
    expect(relativeAge(ago(4), now)).toEqual({ unit: "day", n: 4 });
    expect(relativeAge(ago(7), now)).toEqual({ unit: "week", n: 1 });
    expect(relativeAge(ago(21), now)).toEqual({ unit: "week", n: 3 });
    expect(relativeAge(ago(45), now)).toEqual({ unit: "month", n: 1 });
    expect(relativeAge(ago(400), now)).toEqual({ unit: "year", n: 1 });
  });
  it("returns null for a missing or broken date", () => {
    expect(relativeAge(undefined, now)).toBeNull();
    expect(relativeAge("nope", now)).toBeNull();
  });
});

describe("undoPaths", () => {
  it("removes the project and the dependencies the click added", () => {
    const added = [
      { projectId: "ROOT", path: "mods/root.jar" },
      { projectId: "DEP", path: "mods/dep.jar" },
    ];
    expect(undoPaths(added, new Set(), new Set())).toEqual(["mods/root.jar", "mods/dep.jar"]);
  });
  it("never touches a dependency the pack already had", () => {
    const added = [
      { projectId: "ROOT", path: "mods/root.jar" },
      { projectId: "FABRIC", path: "mods/fabric-api.jar" },
    ];
    expect(undoPaths(added, new Set(["FABRIC"]), new Set(["mods/fabric-api.jar"]))).toEqual(["mods/root.jar"]);
  });
  it("matches an already-present path regardless of case or separator", () => {
    expect(undoPaths([{ path: "mods/A.jar" }], new Set(), new Set(["Mods\\a.jar"]))).toEqual([]);
  });
});

describe("local files", () => {
  it("accepts only jar and zip", () => {
    expect(isAddableFile("Sodium.JAR")).toBe(true);
    expect(isAddableFile("pack.zip")).toBe(true);
    expect(isAddableFile("notes.txt")).toBe(false);
    expect(isAddableFile("mod.jar.disabled")).toBe(false);
  });
  it("files a jar as a mod and a zip by the current tab", () => {
    expect(localFileType("a.jar", "shader")).toBe("mod");
    expect(localFileType("a.zip", "shader")).toBe("shader");
    expect(localFileType("a.zip", "datapack")).toBe("datapack");
    expect(localFileType("a.zip", "mod")).toBe("resourcepack");
  });
  it("takes the last path segment", () => {
    expect(baseName("C:\\Users\\me\\mod.jar")).toBe("mod.jar");
    expect(baseName("/home/me/mod.jar")).toBe("mod.jar");
  });
});

describe("loaderName", () => {
  it("names the manifest loader ids", () => {
    expect(loaderName("fabric-loader")).toBe("Fabric");
    expect(loaderName("neoforge")).toBe("NeoForge");
    expect(loaderName("quilt-loader")).toBe("Quilt");
    expect(loaderName(null)).toBe("");
  });
});
