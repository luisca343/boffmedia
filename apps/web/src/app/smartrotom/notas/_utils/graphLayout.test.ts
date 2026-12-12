import { describe, expect, it } from "vitest";
import { buildGraph, filterNodes, layout, neighbours, onlyNeighbours } from "./graphLayout";

const notes = [
  { id: 1, title: "Equipo Sol", folderId: 10 },
  { id: 2, title: "Matchups", folderId: 10 },
  { id: 3, title: "Ideas", folderId: null },
  { id: 4, title: "Suelta", folderId: null },
];
const index = [
  { id: 1, links: ["matchups", "Matchups contra Luna", "Equipo sol"], snippet: "" },
  { id: 2, links: ["Equipo Sol", "matchups contra luna"], snippet: "" },
  { id: 3, links: ["Ideas", "Equipo Sol"], snippet: "" },
  { id: 4, links: [], snippet: "" },
];

describe("buildGraph", () => {
  const g = buildGraph(notes, index);
  it("makes one ghost per uncreated title, case-insensitively", () => {
    const ghosts = g.nodes.filter((n) => n.ghost);
    expect(ghosts).toHaveLength(1);
    expect(ghosts[0].id).toBe("g:matchups contra luna");
  });
  it("drops self links and duplicates, marks ghost edges", () => {
    expect(g.edges).toHaveLength(5);
    expect(g.edges.filter((e) => e.ghost)).toHaveLength(2);
    expect(g.edges.some((e) => e.a === e.b)).toBe(false);
  });
  it("ignores index rows of notes that are not live", () => {
    const g2 = buildGraph(notes.slice(0, 2), index);
    expect(g2.nodes.filter((n) => !n.ghost)).toHaveLength(2);
    expect(g2.edges.every((e) => e.a === "n1" || e.a === "n2")).toBe(true);
  });
});

describe("neighbours", () => {
  const g = buildGraph(notes, index);
  it("returns both directions", () => {
    expect([...neighbours(g.edges, "n1")].sort()).toEqual(["g:matchups contra luna", "n2", "n3"]);
  });
  it("onlyNeighbours keeps the node, its neighbours and the edges among them", () => {
    const sub = onlyNeighbours(g, "n3");
    expect(sub.nodes.map((n) => n.id).sort()).toEqual(["n1", "n3"]);
    expect(sub.edges).toHaveLength(1);
  });
  it("leaves the graph whole for an unknown id", () => {
    expect(onlyNeighbours(g, "n99")).toBe(g);
  });
  it("filterNodes drops edges to dropped nodes", () => {
    const sub = filterNodes(g, (n) => n.folderId === 10);
    expect(sub.nodes.map((n) => n.id).sort()).toEqual(["n1", "n2"]);
    expect(sub.edges).toHaveLength(2);
  });
});

describe("layout", () => {
  const g = buildGraph(notes, index);
  const opts = { width: 1000, height: 640, pad: 50 };
  it("is deterministic and independent of node order", () => {
    const a = layout(g, opts);
    const b = layout({ nodes: [...g.nodes].reverse(), edges: g.edges }, opts);
    expect([...a.entries()].sort()).toEqual([...b.entries()].sort());
  });
  it("keeps every node inside the padded box and apart from the others", () => {
    const pos = layout(g, opts);
    expect(pos.size).toBe(g.nodes.length);
    const pts = [...pos.values()];
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(50 - 0.1);
      expect(p.x).toBeLessThanOrEqual(950 + 0.1);
      expect(p.y).toBeGreaterThanOrEqual(50 - 0.1);
      expect(p.y).toBeLessThanOrEqual(590 + 0.1);
    }
    for (let i = 0; i < pts.length; i++)
      for (let j = i + 1; j < pts.length; j++) expect(Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y)).toBeGreaterThan(5);
  });
  it("pins the centre node at the middle", () => {
    const pos = layout(g, { width: 268, height: 170, pad: 30, center: "n1" });
    expect(pos.get("n1")).toEqual({ x: 134, y: 85 });
  });
  it("handles empty and single-node graphs", () => {
    expect(layout({ nodes: [], edges: [] }, opts).size).toBe(0);
    expect(layout({ nodes: [g.nodes[0]], edges: [] }, opts).get("n1")).toEqual({ x: 500, y: 320 });
  });
});
