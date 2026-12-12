import { describe, expect, it } from "vitest";
import { matchShortcut, type KeyLike } from "./useShortcuts";

const ev = (key: string, o: Partial<KeyLike> = {}): KeyLike => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  repeat: false,
  ...o,
});

describe("matchShortcut", () => {
  it("matches the chords", () => {
    expect(matchShortcut(ev("k", { ctrlKey: true }))).toBe("search");
    expect(matchShortcut(ev("K", { metaKey: true }))).toBe("search");
    expect(matchShortcut(ev("n", { ctrlKey: true, altKey: true }))).toBe("newNote");
    expect(matchShortcut(ev("\\", { ctrlKey: true }))).toBe("splitToggle");
    expect(matchShortcut(ev("ArrowLeft", { altKey: true }))).toBe("back");
    expect(matchShortcut(ev("ArrowRight", { altKey: true }))).toBe("forward");
    expect(matchShortcut(ev("Escape"))).toBe("escape");
  });

  it("ignores repeats and unrelated keys", () => {
    expect(matchShortcut(ev("k", { ctrlKey: true, repeat: true }))).toBeNull();
    expect(matchShortcut(ev("a"))).toBeNull();
    expect(matchShortcut(ev("k"))).toBeNull();
    expect(matchShortcut(ev("n", { ctrlKey: true }))).toBeNull();
  });

  it("in a field it does not own, only the Ctrl chords fire", () => {
    expect(matchShortcut(ev("k", { ctrlKey: true }), true)).toBe("search");
    expect(matchShortcut(ev("n", { ctrlKey: true, altKey: true }), true)).toBe("newNote");
    expect(matchShortcut(ev("Escape"), true)).toBeNull();
    expect(matchShortcut(ev("ArrowLeft", { altKey: true }), true)).toBeNull();
  });

  it("does not treat Ctrl Alt Left as Alt Left", () => {
    expect(matchShortcut(ev("ArrowLeft", { altKey: true, ctrlKey: true }))).toBeNull();
  });
});
