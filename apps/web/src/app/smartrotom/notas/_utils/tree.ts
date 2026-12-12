import type { NoteFolder } from "@boffmedia/shared";

export interface FolderNode extends NoteFolder {
  children: FolderNode[];
  depth: number;
  /** Notes directly in this folder (0 when no notes were given). */
  count: number;
  /** Notes in this folder and every descendant. */
  total: number;
}

/** A folder id plus all of its descendants (for "notes in this folder" views). */
export function descendants(folders: NoteFolder[], rootId: number): Set<number> {
  const childrenOf = new Map<number | null, NoteFolder[]>();
  for (const f of folders) {
    const key = f.parentId ?? null;
    (childrenOf.get(key) ?? childrenOf.set(key, []).get(key)!).push(f);
  }
  const out = new Set<number>();
  const walk = (id: number) => {
    out.add(id);
    for (const c of childrenOf.get(id) ?? []) walk(c.id);
  };
  walk(rootId);
  return out;
}

/** Nest a flat folder list into a tree (roots = null parent), with note counts and depth. */
export function buildFolderTree(
  folders: NoteFolder[],
  notes: { folderId?: number | null }[] = [],
): FolderNode[] {
  const childrenOf = new Map<number | null, NoteFolder[]>();
  for (const f of folders) {
    const key = f.parentId ?? null;
    (childrenOf.get(key) ?? childrenOf.set(key, []).get(key)!).push(f);
  }
  const direct = new Map<number, number>();
  for (const n of notes) {
    if (n.folderId != null) direct.set(n.folderId, (direct.get(n.folderId) ?? 0) + 1);
  }
  const build = (parent: number | null, depth: number, seen: Set<number>): FolderNode[] =>
    (childrenOf.get(parent) ?? [])
      .filter((f) => !seen.has(f.id)) // a parent cycle in bad data must not recurse forever
      .map((f) => {
        const children = build(f.id, depth + 1, new Set(seen).add(f.id));
        const count = direct.get(f.id) ?? 0;
        return {
          ...f,
          depth,
          children,
          count,
          total: count + children.reduce((a, c) => a + c.total, 0),
        };
      });
  return build(null, 0, new Set());
}

/** Visible rows of the tree in display order, honouring which folders are expanded. */
export function visibleRows(tree: FolderNode[], expanded: ReadonlySet<number>): FolderNode[] {
  const out: FolderNode[] = [];
  const walk = (nodes: FolderNode[]) => {
    for (const n of nodes) {
      out.push(n);
      if (expanded.has(n.id)) walk(n.children);
    }
  };
  walk(tree);
  return out;
}

export function toggleExpanded(expanded: ReadonlySet<number>, id: number): Set<number> {
  const next = new Set(expanded);
  if (!next.delete(id)) next.add(id);
  return next;
}

/**
 * Keyboard Left/Right on a folder row (WAI-ARIA tree pattern).
 * Right: collapsed parent expands, expanded parent moves to its first child.
 * Left: expanded parent collapses, otherwise move to the parent. `focusId` is
 * unchanged when nothing applies.
 */
export function stepTree(
  tree: FolderNode[],
  expanded: ReadonlySet<number>,
  id: number,
  key: "Left" | "Right",
): { expanded: Set<number>; focusId: number } {
  const parentOf = new Map<number, number>();
  const byId = new Map<number, FolderNode>();
  const index = (nodes: FolderNode[], parent: number | null) => {
    for (const n of nodes) {
      byId.set(n.id, n);
      if (parent != null) parentOf.set(n.id, parent);
      index(n.children, n.id);
    }
  };
  index(tree, null);
  const node = byId.get(id);
  const next = new Set(expanded);
  if (!node) return { expanded: next, focusId: id };
  const open = expanded.has(id) && node.children.length > 0;
  if (key === "Right") {
    if (node.children.length === 0) return { expanded: next, focusId: id };
    if (!open) return { expanded: next.add(id), focusId: id };
    return { expanded: next, focusId: node.children[0].id };
  }
  if (open) {
    next.delete(id);
    return { expanded: next, focusId: id };
  }
  return { expanded: next, focusId: parentOf.get(id) ?? id };
}

/** A folder can move under `targetParentId` (null = root) unless that is itself or a descendant. */
export function canMoveFolder(
  folders: NoteFolder[],
  id: number,
  targetParentId: number | null,
): boolean {
  if (targetParentId == null) return true;
  return !descendants(folders, id).has(targetParentId);
}
