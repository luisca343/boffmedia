import { describe, expect, it } from "vitest";
import { SLASH_ITEMS, filterSlashItems, fold } from "./slashItems";

describe("slash items", () => {
  it("every item has a label key, a command and es + en keywords", () => {
    const ids = new Set<string>();
    for (const i of SLASH_ITEMS) {
      expect(i.labelKey).toBeTruthy();
      expect(i.command).toBeTruthy();
      expect(i.keywords.length).toBeGreaterThan(1);
      expect(ids.has(i.id)).toBe(false);
      ids.add(i.id);
    }
  });

  it("returns everything for an empty query", () => {
    expect(filterSlashItems("")).toHaveLength(SLASH_ITEMS.length);
  });

  it("ignores accents and case", () => {
    expect(fold("Título")).toBe("titulo");
    const a = filterSlashItems("TÍTULO").map((i) => i.id);
    const b = filterSlashItems("titulo").map((i) => i.id);
    expect(a).toEqual(b);
    expect(a).toContain("h1");
    expect(filterSlashItems("códig").map((i) => i.id)).toEqual(["code"]);
  });

  it("matches english and spanish keywords", () => {
    expect(filterSlashItems("table").map((i) => i.id)).toContain("table");
    expect(filterSlashItems("tabla").map((i) => i.id)).toContain("table");
    expect(filterSlashItems("tareas").map((i) => i.id)).toContain("todo");
  });

  it("offers the callout and image items, found by their es + en names", () => {
    expect(SLASH_ITEMS.map((i) => i.command)).toEqual(expect.arrayContaining(["callout", "image"]));
    expect(filterSlashItems("aviso").map((i) => i.id)).toContain("callout");
    expect(filterSlashItems("callout").map((i) => i.id)).toContain("callout");
    expect(filterSlashItems("imagen").map((i) => i.id)).toEqual(["image"]);
    expect(filterSlashItems("picture").map((i) => i.id)).toEqual(["image"]);
  });

  it("returns nothing when nothing matches", () => {
    expect(filterSlashItems("zzzz")).toEqual([]);
  });

  it("matches the translated label", () => {
    const labels: Record<string, string> = { code: "Bloque raro" };
    const r = filterSlashItems("raro", (i) => labels[i.id] ?? i.labelKey);
    expect(r.map((i) => i.id)).toEqual(["code"]);
  });

  it("offers the card commands, and only the location stamp is in-game only", () => {
    const byCommand = (c: string) => SLASH_ITEMS.find((i) => i.command === c);
    expect(byCommand("pokemon")?.inGameOnly).toBeUndefined();
    expect(byCommand("location")?.inGameOnly).toBe(true);
  });
});
