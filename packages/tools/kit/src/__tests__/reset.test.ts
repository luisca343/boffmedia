import { describe, expect, it } from "vitest";
import { isShallowDirty } from "../reset";

describe("isShallowDirty", () => {
  const defaults = { gen: 9, mode: "a", tags: null as string | null };

  it("is clean when every field matches", () => {
    expect(isShallowDirty({ ...defaults }, defaults)).toBe(false);
  });

  it("is dirty when a field differs", () => {
    expect(isShallowDirty({ ...defaults, mode: "b" }, defaults)).toBe(true);
  });

  it("detects a key present on only one side", () => {
    expect(isShallowDirty({ ...defaults, extra: 1 } as typeof defaults & { extra: number }, defaults)).toBe(true);
  });

  it("treats NaN as equal to itself", () => {
    expect(isShallowDirty({ n: NaN }, { n: NaN })).toBe(false);
  });
});
