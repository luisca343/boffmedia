import { describe, expect, it } from "vitest";
import { backlinks, linkKey, outgoing, resolve, type LinkIndexEntry } from "./wikilinks";

const notes = [
  { id: 1, title: "Equipo Sol" },
  { id: 2, title: "Matchups" },
  { id: 3, title: "Ideas" },
];
const index: LinkIndexEntry[] = [
  { id: 1, links: ["matchups", "Matchups contra Luna"], snippet: "Plan del equipo" },
  { id: 2, links: ["Equipo  Sol"], snippet: "Notas de matchups" },
  { id: 3, links: ["Ideas", "equipo sol"], snippet: "Cosas por probar" },
];

describe("linkKey", () => {
  it("ignores case and repeated spaces", () => {
    expect(linkKey("  Equipo   SOL ")).toBe("equipo sol");
  });
});

describe("resolve", () => {
  it("matches case-insensitively against live titles", () => {
    expect(resolve("MATCHUPS", notes)).toBe(2);
  });
  it("returns null for an uncreated or renamed title", () => {
    expect(resolve("Matchups contra Luna", notes)).toBeNull();
    expect(resolve("", notes)).toBeNull();
  });
});

describe("backlinks", () => {
  it("lists the other notes that link to the title, with their snippet", () => {
    expect(backlinks(1, index, notes)).toEqual([
      { id: 2, title: "Matchups", snippet: "Notas de matchups" },
      { id: 3, title: "Ideas", snippet: "Cosas por probar" },
    ]);
  });
  it("excludes self links and notes that are no longer live", () => {
    expect(backlinks(3, index, notes)).toEqual([]);
    expect(backlinks(1, index, notes.filter((n) => n.id !== 3)).map((b) => b.id)).toEqual([2]);
  });
  it("is empty when the note is not live", () => {
    expect(backlinks(9, index, notes)).toEqual([]);
  });
});

describe("outgoing", () => {
  it("marks links with no live target as unresolved", () => {
    expect(outgoing(1, index, notes)).toEqual([
      { title: "matchups", id: 2 },
      { title: "Matchups contra Luna", id: null },
    ]);
  });
  it("is empty for a note missing from the index", () => {
    expect(outgoing(9, index, notes)).toEqual([]);
  });
});
