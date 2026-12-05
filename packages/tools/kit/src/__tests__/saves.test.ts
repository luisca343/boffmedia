import { describe, expect, it } from "vitest";
import { makeSaveId, normalizeSaveName, renameSave, sortSaves, SAVE_NAME_MAX, type SavedConfig } from "../saves";

const row = (id: string, name: string, updatedAt: number): SavedConfig<number> => ({ id, name, value: 0, updatedAt });

describe("saves", () => {
  it("normalises names and falls back when blank", () => {
    expect(normalizeSaveName("  my   build ", "Untitled")).toBe("my build");
    expect(normalizeSaveName("   ", "Untitled")).toBe("Untitled");
    expect(normalizeSaveName("x".repeat(200), "Untitled")).toHaveLength(SAVE_NAME_MAX);
  });

  it("sorts most recent first without mutating the input", () => {
    const input = [row("a", "A", 1), row("b", "B", 3), row("c", "C", 2)];
    expect(sortSaves(input).map((s) => s.id)).toEqual(["b", "c", "a"]);
    expect(input.map((s) => s.id)).toEqual(["a", "b", "c"]);
  });

  it("renames one entry and bumps its timestamp", () => {
    const out = renameSave([row("a", "A", 1), row("b", "B", 2)], "a", "Renamed", 9);
    expect(out[0]).toMatchObject({ id: "a", name: "Renamed", updatedAt: 9 });
    expect(out[1]).toMatchObject({ id: "b", name: "B", updatedAt: 2 });
  });

  it("leaves the list alone for an unknown id", () => {
    const out = renameSave([row("a", "A", 1)], "zzz", "X", 9);
    expect(out).toEqual([row("a", "A", 1)]);
  });

  it("makes distinct ids from distinct randomness", () => {
    let n = 0;
    const rnd = () => (n += 0.25) % 1;
    expect(makeSaveId(1000, rnd)).not.toBe(makeSaveId(1000, rnd));
  });
});
