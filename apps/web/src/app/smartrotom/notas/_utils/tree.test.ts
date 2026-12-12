import { describe, expect, it } from "vitest";
import type { NoteFolder } from "@boffmedia/shared";
import {
  buildFolderTree,
  canMoveFolder,
  stepTree,
  toggleExpanded,
  visibleRows,
} from "./tree";

const f = (id: number, parentId: number | null): NoteFolder =>
  ({ id, parentId, name: `f${id}`, color: "m1" }) as unknown as NoteFolder;

// 1 > (2 > 4), 3 ; 5
const folders = [f(1, null), f(2, 1), f(3, 1), f(4, 2), f(5, null)];
const notes = [{ folderId: 1 }, { folderId: 2 }, { folderId: 4 }, { folderId: 4 }, { folderId: null }];

describe("buildFolderTree", () => {
  it("nests with depth", () => {
    const tree = buildFolderTree(folders, notes);
    expect(tree.map((n) => n.id)).toEqual([1, 5]);
    expect(tree[0].children.map((n) => n.id)).toEqual([2, 3]);
    expect(tree[0].children[0].children[0].depth).toBe(2);
  });

  it("counts direct and total notes", () => {
    const [one] = buildFolderTree(folders, notes);
    expect(one.count).toBe(1);
    expect(one.total).toBe(4);
    expect(one.children[0].total).toBe(3);
  });

  it("survives a parent cycle", () => {
    expect(() => buildFolderTree([f(1, 2), f(2, 1)])).not.toThrow();
  });
});

describe("expand and collapse", () => {
  const tree = buildFolderTree(folders, notes);

  it("lists only visible rows", () => {
    expect(visibleRows(tree, new Set()).map((n) => n.id)).toEqual([1, 5]);
    expect(visibleRows(tree, new Set([1, 2])).map((n) => n.id)).toEqual([1, 2, 4, 3, 5]);
  });

  it("toggles", () => {
    expect([...toggleExpanded(new Set([1]), 1)]).toEqual([]);
    expect([...toggleExpanded(new Set(), 2)]).toEqual([2]);
  });

  it("Right expands then enters; Left collapses then goes to the parent", () => {
    let r = stepTree(tree, new Set(), 1, "Right");
    expect(r.expanded.has(1)).toBe(true);
    expect(r.focusId).toBe(1);
    r = stepTree(tree, r.expanded, 1, "Right");
    expect(r.focusId).toBe(2);
    r = stepTree(tree, r.expanded, 2, "Left");
    expect(r.focusId).toBe(1);
    r = stepTree(tree, r.expanded, 1, "Left");
    expect(r.expanded.has(1)).toBe(false);
    expect(r.focusId).toBe(1);
  });

  it("leaves a childless folder alone on Right", () => {
    const r = stepTree(tree, new Set(), 5, "Right");
    expect(r.focusId).toBe(5);
    expect(r.expanded.size).toBe(0);
  });
});

describe("canMoveFolder", () => {
  it("rejects moving a folder into itself or its subtree", () => {
    expect(canMoveFolder(folders, 1, 1)).toBe(false);
    expect(canMoveFolder(folders, 1, 4)).toBe(false);
    expect(canMoveFolder(folders, 2, 4)).toBe(false);
  });

  it("allows siblings, other branches and the root", () => {
    expect(canMoveFolder(folders, 2, 5)).toBe(true);
    expect(canMoveFolder(folders, 4, 1)).toBe(true);
    expect(canMoveFolder(folders, 4, null)).toBe(true);
  });
});
