import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { handModKey, handModLabels, keepOutOfPack, pendingHandMods } from "./handMods";
import { messages } from "../i18n/messages";
import { adoptMod, restorePackMod } from "./localPackEdit";
import { instanceDeletePath, instanceInstallFiles, localPackAdoptMod, localPackSave } from "../runtime";
import type { HandJar, HandMod } from "./types";

const hash = (char: string) => char.repeat(128);

vi.mock("../i18n", () => ({ translate: (_ns: string, key: string) => key }));
vi.mock("../runtime", () => ({
  localPackGet: async () => ({
    version: {
      id: "original",
      files: [
        {
          path: "mods/Teras-0.2.0.jar", sha512: "a".repeat(128), fileSize: 20,
          env: { client: "optional", server: "required" },
          source: { kind: "override", blobSha512: "a".repeat(128) },
        },
        {
          path: "mods/keep.jar", sha512: "b".repeat(128), fileSize: 1,
          env: { client: "required", server: "required" },
          source: { kind: "modrinth", projectId: "p", versionId: "v" },
        },
      ],
      optionalGroups: [
        { id: "g", name: "G", features: [{ id: "teras", name: "Teras", default: true, paths: ["mods/Teras-0.2.0.jar"] }] },
      ],
    },
  }),
  localPackAdoptMod: vi.fn(async (_slug, _id, _path, _old, manifest) => manifest),
  localPackReplaceFile: vi.fn(),
  localPackSave: vi.fn(),
  instanceDeletePath: vi.fn(),
  instanceInstallFiles: vi.fn(async () => true),
}));

const oldJar: HandJar = { path: "mods/Teras-0.2.0.jar", sha512: hash("a"), size: 20, name: "Teras", version: "0.2.0" };
const newJar: HandJar = { path: "mods/Teras-0.3.0.jar", sha512: hash("c"), size: 30, name: "Teras", version: "0.3.0" };
const replaced: HandMod = { kind: "replaced", file: newJar, pack: oldJar, packOnDisk: false, packInstalled: true };
const added: HandMod = { kind: "added", file: newJar, pack: null, packOnDisk: false, packInstalled: false };

beforeEach(() => {
  vi.clearAllMocks();
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
    removeItem: (key: string) => values.delete(key),
  });
});
afterEach(() => vi.unstubAllGlobals());

describe("pendingHandMods", () => {
  it("stops asking about a jar kept out of that pack, and only that jar", () => {
    keepOutOfPack("local-a", newJar.sha512);
    expect(pendingHandMods("local-a", [added])).toEqual([]);
    expect(pendingHandMods("local-b", [added])).toEqual([added]);
    const rebuilt = { ...added, file: { ...newJar, sha512: hash("d") } };
    expect(pendingHandMods("local-a", [rebuilt])).toEqual([rebuilt]);
  });

  it("never hides a change the next launch would undo", () => {
    keepOutOfPack("local-a", newJar.sha512);
    expect(pendingHandMods("local-a", [replaced])).toEqual([replaced]);
  });
});

describe("handModLabels", () => {
  it("names both sides by version, or by file when the version is the same", () => {
    expect(handModLabels(replaced)).toEqual({ name: "Teras", folder: "0.3.0", pack: "0.2.0" });
    const rebuilt = { ...replaced, file: { ...newJar, version: "0.2.0" } };
    expect(handModLabels(rebuilt)).toEqual({
      name: "Teras", folder: "Teras-0.3.0.jar", pack: "Teras-0.2.0.jar",
    });
  });

  it("falls back to the file name when the jar says nothing", () => {
    const plain = { ...added, file: { ...newJar, name: null, version: null } };
    expect(handModLabels(plain).name).toBe("Teras-0.3.0.jar");
    expect(handModKey(plain)).toBe(handModKey(added));
  });
});

it("says the same in both languages", () => {
  const copy = (locale: "es" | "en") =>
    (messages[locale] as Record<string, Record<string, string>>).handMods;
  const es = copy("es");
  const en = copy("en");
  expect(Object.keys(en)).toEqual(Object.keys(es));
  const holes = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(es)) {
    expect(holes(en[key]), key).toEqual(holes(es[key]));
  }
});

describe("adoptMod", () => {
  it("puts the new version in the old one's place, options included", async () => {
    await adoptMod("local-a", newJar, oldJar.path);
    expect(localPackAdoptMod).toHaveBeenCalledTimes(1);
    const [slug, previousId, path, old, manifest] = vi.mocked(localPackAdoptMod).mock.calls[0];
    expect([slug, previousId, path, old]).toEqual(["local-a", "original", newJar.path, oldJar.path]);
    const version = (manifest as { version: { id: string; files: unknown[]; optionalGroups: unknown } }).version;
    expect(version.id).not.toBe("original");
    expect(version.files).toHaveLength(2);
    expect(version.files[0]).toEqual({
      path: newJar.path, sha512: newJar.sha512, fileSize: 30,
      env: { client: "optional", server: "required" },
      source: { kind: "override", blobSha512: newJar.sha512 },
    });
    expect(version.optionalGroups).toMatchObject([{ features: [{ id: "teras", paths: [newJar.path] }] }]);
    expect(localPackSave).not.toHaveBeenCalled();
  });

  it("adds an unknown jar as one more file", async () => {
    await adoptMod("local-a", { ...newJar, path: "mods/other.jar" });
    const manifest = vi.mocked(localPackAdoptMod).mock.calls[0][4] as { version: { files: { path: string }[] } };
    expect(manifest.version.files.map((f) => f.path)).toEqual([
      "mods/Teras-0.2.0.jar", "mods/keep.jar", "mods/other.jar",
    ]);
  });

  it("refuses when the pack no longer holds the file it replaces", async () => {
    await expect(adoptMod("local-a", newJar, "mods/gone.jar")).rejects.toThrow("updateError");
    expect(localPackAdoptMod).not.toHaveBeenCalled();
  });
});

describe("restorePackMod", () => {
  it("puts the pack's file back before deleting the player's", async () => {
    await restorePackMod("local-a", replaced);
    expect(instanceInstallFiles).toHaveBeenCalledWith("local-a", expect.anything(), [oldJar.path], "original");
    expect(instanceDeletePath).toHaveBeenCalledWith("local-a", newJar.path);
  });

  it("deletes nothing when the pack's file cannot be put back", async () => {
    vi.mocked(instanceInstallFiles).mockResolvedValueOnce(false);
    await expect(restorePackMod("local-a", replaced)).rejects.toThrow("restoreError");
    expect(instanceDeletePath).not.toHaveBeenCalled();
  });

  it("does not delete the file it has just written over", async () => {
    const changed: HandMod = {
      kind: "changed", file: { ...newJar, path: oldJar.path }, pack: oldJar, packOnDisk: false, packInstalled: true,
    };
    await restorePackMod("local-a", changed);
    expect(instanceInstallFiles).toHaveBeenCalledTimes(1);
    expect(instanceDeletePath).not.toHaveBeenCalled();
  });

  it("only deletes when both versions are in the folder", async () => {
    await restorePackMod("local-a", { ...replaced, packOnDisk: true });
    expect(instanceInstallFiles).not.toHaveBeenCalled();
    expect(instanceDeletePath).toHaveBeenCalledWith("local-a", newJar.path);
  });
});
