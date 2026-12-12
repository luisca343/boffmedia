// Graph model + deterministic layout shared by the panel's local map and the Mapa view (RF-21,
// RF-22). Nodes are live notes plus "ghost" nodes for link titles nothing has been created for.
// The layout is a small seeded force simulation: the same notes and links always land in the same
// places, so the map does not reshuffle between visits.
import { linkKey, resolve, type LinkIndexEntry } from "./wikilinks";

export interface GraphNode {
  /** `n<id>` for a note, `g:<linkKey>` for a title that does not exist yet. */
  id: string;
  /** Note id; null for a ghost. */
  noteId: number | null;
  title: string;
  folderId: number | null;
  ghost: boolean;
}

export interface GraphEdge {
  a: string;
  b: string;
  /** The link points at a title with no note. */
  ghost: boolean;
}

export interface Graph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Point {
  x: number;
  y: number;
}

interface GraphNote {
  id: number;
  title: string;
  folderId: number | null;
}

export const noteNodeId = (id: number) => `n${id}`;

/** Notes as nodes, each distinct link as an edge; unresolved titles become one ghost node each. */
export function buildGraph(notes: readonly GraphNote[], index: readonly LinkIndexEntry[]): Graph {
  const nodes: GraphNode[] = notes.map((n) => ({
    id: noteNodeId(n.id),
    noteId: n.id,
    title: n.title,
    folderId: n.folderId,
    ghost: false,
  }));
  const ghosts = new Map<string, GraphNode>();
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();
  const live = new Set(notes.map((n) => n.id));
  for (const e of index) {
    if (!live.has(e.id)) continue;
    for (const title of e.links) {
      const target = resolve(title, notes);
      if (target === e.id) continue;
      let to: string;
      if (target != null) {
        to = noteNodeId(target);
      } else {
        const key = linkKey(title);
        if (!key) continue;
        to = `g:${key}`;
        if (!ghosts.has(to)) ghosts.set(to, { id: to, noteId: null, title: title.trim(), folderId: null, ghost: true });
      }
      const from = noteNodeId(e.id);
      const k = `${from}>${to}`;
      if (seen.has(k)) continue;
      seen.add(k);
      edges.push({ a: from, b: to, ghost: target == null });
    }
  }
  return { nodes: [...nodes, ...ghosts.values()], edges };
}

/** Ids directly linked to `id` (either direction), not including `id`. */
export function neighbours(edges: readonly GraphEdge[], id: string): Set<string> {
  const out = new Set<string>();
  for (const e of edges) {
    if (e.a === id) out.add(e.b);
    else if (e.b === id) out.add(e.a);
  }
  return out;
}

/** The sub-graph of `id` and its neighbours ("Solo vecinas"). Unknown id leaves the graph whole. */
export function onlyNeighbours(g: Graph, id: string | null): Graph {
  if (!id || !g.nodes.some((n) => n.id === id)) return g;
  const keep = neighbours(g.edges, id);
  keep.add(id);
  return {
    nodes: g.nodes.filter((n) => keep.has(n.id)),
    edges: g.edges.filter((e) => keep.has(e.a) && keep.has(e.b)),
  };
}

/** Same graph restricted to the nodes `keep` accepts; edges to a dropped node go with it. */
export function filterNodes(g: Graph, keep: (n: GraphNode) => boolean): Graph {
  const nodes = g.nodes.filter(keep);
  const ids = new Set(nodes.map((n) => n.id));
  return { nodes, edges: g.edges.filter((e) => ids.has(e.a) && ids.has(e.b)) };
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface LayoutOptions {
  width: number;
  height: number;
  /** Empty margin kept free of node centres. */
  pad?: number;
  seed?: number;
  /** Node pinned at the centre (the open note in the local map). */
  center?: string;
}

/**
 * Positions for every node inside [pad, width-pad] x [pad, height-pad]. Deterministic for a given
 * graph and seed; node order does not matter (ids are sorted before simulating).
 */
export function layout(g: Graph, opts: LayoutOptions): Map<string, Point> {
  const { width, height, pad = 40, seed = 7, center } = opts;
  const ids = g.nodes.map((n) => n.id).sort();
  const out = new Map<string, Point>();
  const n = ids.length;
  if (!n) return out;
  const cx = width / 2;
  const cy = height / 2;
  if (n === 1) {
    out.set(ids[0], { x: cx, y: cy });
    return out;
  }

  const rand = mulberry32(seed);
  const at = new Map(ids.map((id, i) => [id, i]));
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const radius = Math.min(width, height) * 0.38;
  ids.forEach((_, i) => {
    const ang = (i / n) * Math.PI * 2 + rand() * 0.6;
    const r = radius * (0.35 + rand() * 0.65);
    x[i] = cx + Math.cos(ang) * r * (width / Math.min(width, height));
    y[i] = cy + Math.sin(ang) * r * (height / Math.min(width, height));
  });
  const pin = center != null && at.has(center) ? at.get(center)! : -1;
  if (pin >= 0) {
    x[pin] = cx;
    y[pin] = cy;
  }

  const links: [number, number][] = [];
  for (const e of g.edges) {
    const a = at.get(e.a);
    const b = at.get(e.b);
    if (a != null && b != null && a !== b) links.push([a, b]);
  }

  // Ideal spacing from the available area; repulsion k²/d, spring d²/k, gentle pull to the centre.
  const k = Math.sqrt((width * height) / n) * 0.62;
  const iters = n > 300 ? 90 : n > 120 ? 150 : 240;
  const dx = new Float64Array(n);
  const dy = new Float64Array(n);
  for (let it = 0; it < iters; it++) {
    const temp = (Math.min(width, height) / 8) * (1 - it / iters) + 0.5;
    dx.fill(0);
    dy.fill(0);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let ex = x[i] - x[j];
        let ey = y[i] - y[j];
        let d2 = ex * ex + ey * ey;
        if (d2 < 0.01) {
          // Coincident: push apart along a fixed, index-derived direction (stays deterministic).
          ex = ((i * 31 + j) % 7) - 3 || 1;
          ey = ((i * 17 + j) % 5) - 2 || 1;
          d2 = ex * ex + ey * ey;
        }
        const d = Math.sqrt(d2);
        const f = (k * k) / d2;
        dx[i] += (ex / d) * f * d;
        dy[i] += (ey / d) * f * d;
        dx[j] -= (ex / d) * f * d;
        dy[j] -= (ey / d) * f * d;
      }
    }
    for (const [a, b] of links) {
      const ex = x[a] - x[b];
      const ey = y[a] - y[b];
      const d = Math.sqrt(ex * ex + ey * ey) || 0.01;
      const f = (d * d) / k;
      dx[a] -= (ex / d) * f;
      dy[a] -= (ey / d) * f;
      dx[b] += (ex / d) * f;
      dy[b] += (ey / d) * f;
    }
    for (let i = 0; i < n; i++) {
      dx[i] += (cx - x[i]) * 0.9;
      dy[i] += (cy - y[i]) * 0.9;
      const len = Math.sqrt(dx[i] * dx[i] + dy[i] * dy[i]) || 1;
      const step = Math.min(len, temp);
      x[i] += (dx[i] / len) * step;
      y[i] += (dy[i] / len) * step;
    }
    if (pin >= 0) {
      x[pin] = cx;
      y[pin] = cy;
    }
  }

  // Fit into the padded box (the pinned centre keeps its place when it is the only anchor).
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    minX = Math.min(minX, x[i]);
    maxX = Math.max(maxX, x[i]);
    minY = Math.min(minY, y[i]);
    maxY = Math.max(maxY, y[i]);
  }
  const spanX = maxX - minX || 1;
  const spanY = maxY - minY || 1;
  const sx = (width - 2 * pad) / spanX;
  const sy = (height - 2 * pad) / spanY;
  // Keep the aspect of the simulation unless one axis is badly under-used.
  const s = Math.min(sx, sy);
  const scaleX = spanX * s < (width - 2 * pad) * 0.5 ? sx : s;
  const scaleY = spanY * s < (height - 2 * pad) * 0.5 ? sy : s;
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  ids.forEach((id, i) => {
    out.set(id, {
      x: Math.round((cx + (x[i] - midX) * scaleX) * 10) / 10,
      y: Math.round((cy + (y[i] - midY) * scaleY) * 10) / 10,
    });
  });
  if (pin >= 0) {
    // Re-centre on the pinned node by shifting everything, then clamp into the box.
    const c = out.get(center!)!;
    const ox = cx - c.x;
    const oy = cy - c.y;
    for (const [id, p] of out) {
      out.set(id, {
        x: Math.min(width - pad, Math.max(pad, Math.round((p.x + ox) * 10) / 10)),
        y: Math.min(height - pad, Math.max(pad, Math.round((p.y + oy) * 10) / 10)),
      });
    }
  }
  return out;
}
