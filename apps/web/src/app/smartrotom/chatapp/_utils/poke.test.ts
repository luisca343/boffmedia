import { describe, expect, it } from "vitest";
import type { ChatVM, MsgVM } from "../_types/view";
import { previewOf } from "./preview";
import { quoteText } from "./quote";
import { search } from "./search";
import { activeBox, boxEntries, buildPoke, filledBoxes, hasHeldItem, isPokePending, parsePoke, pokeName, stepBox, teamSlots, typesFor } from "./poke";

const snap = { dex: 129, species: "Magikarp", form: "base", palette: "none", name: "Splash", level: 12, nature: "Jolly", ability: "Swift Swim", item: "item.minecraft.air", moves: ["Splash", null, "Tackle", "", "a", "b"], ownerUuid: "u1" };
const body = JSON.stringify(snap);
const t = (key: string, v?: Record<string, string | number | Date>) => (v?.name ? `${key}:${v.name}` : key);
const row = (content: string): MsgVM => ({ id: 1, chatId: 1, uuid: "u1", type: "poke", content, createdAt: new Date().toISOString(), reactions: [], readBy: [], status: "sent" }) as unknown as MsgVM;
const chatWith = (content: string): ChatVM => ({ id: 1, type: 2, name: "x", members: [], messages: [row(content)], unread: 0 }) as unknown as ChatVM;

describe("parsePoke", () => {
  it("reads the snapshot and keeps at most four real moves", () => {
    const d = parsePoke(body)!;
    expect(d.species).toBe("Magikarp");
    expect(d.moves).toEqual(["Splash", "Tackle", "a", "b"]);
  });
  it("rejects broken or incomplete bodies and the pending one", () => {
    expect(parsePoke("{")).toBeNull();
    expect(parsePoke("null")).toBeNull();
    expect(parsePoke(JSON.stringify({ ...snap, ownerUuid: "" }))).toBeNull();
    expect(parsePoke(JSON.stringify({ ...snap, dex: "x" }))).toBeNull();
    expect(parsePoke(buildPoke({ source: "team", slot: 0 }).content)).toBeNull();
  });
  it("tells the pending placeholder apart", () => {
    expect(isPokePending(buildPoke({ source: "team", slot: 0 }).content)).toBe(true);
    expect(isPokePending(body)).toBe(false);
    expect(isPokePending("{")).toBe(false);
  });
});

describe("buildPoke", () => {
  it("sends only where to read it, 0-based", () => {
    expect(JSON.parse(buildPoke({ source: "team", slot: 2 }).message)).toEqual({ source: "team", slot: 2 });
    expect(JSON.parse(buildPoke({ source: "pc", slot: 5, box: 3 }).message)).toEqual({ source: "pc", slot: 5, box: 3 });
    expect(buildPoke({ source: "team", slot: 0 }).type).toBe("poke");
  });
});

describe("names, items and types", () => {
  it("prefers a real nickname", () => {
    expect(pokeName({ name: "Splash", species: "Magikarp" })).toBe("Splash");
    expect(pokeName({ name: "magikarp", species: "Magikarp" })).toBe("Magikarp");
    expect(pokeName({ name: "", species: "Magikarp" })).toBe("Magikarp");
  });
  it("treats the game's empty hand as no item", () => {
    expect(hasHeldItem("item.minecraft.air")).toBe(false);
    expect(hasHeldItem("Leftovers")).toBe(true);
  });
  it("takes types from the named form, else the first", () => {
    const by = { 3: { forms: [{ name: "base", types: ["Grass", "Poison"] }, { name: "mega", types: ["Grass"] }] } };
    expect(typesFor({ dex: 3, form: "mega" }, by)).toEqual(["grass"]);
    expect(typesFor({ dex: 3, form: "x" }, by)).toEqual(["grass", "poison"]);
    expect(typesFor({ dex: 9 }, by)).toEqual([]);
  });
});

describe("pickability", () => {
  const mon = { dex: 1, species: "Bulbasaur", level: 5 };
  it("pads the team to six and leaves empty slots null", () => {
    const s = teamSlots([mon, null, mon]);
    expect(s).toHaveLength(6);
    expect(s.map(Boolean)).toEqual([true, false, true, false, false, false]);
    expect(teamSlots(undefined).every((x) => x === null)).toBe(true);
  });
  const pc = [
    { pokemon: mon, box: 2, index: 4 },
    { pokemon: null, box: 2, index: 1 },
    { pokemon: mon, box: 0, index: 3 },
    { pokemon: mon, box: 2, index: 0 },
  ];
  it("lists only boxes with Pokémon and their entries by slot", () => {
    expect(filledBoxes(pc)).toEqual([0, 2]);
    expect(boxEntries(pc, 2).map((e) => e.index)).toEqual([0, 4]);
    expect(filledBoxes([])).toEqual([]);
  });
  it("keeps a valid box, falls back to the first, and steps with wrap", () => {
    expect(activeBox([0, 2], 2)).toBe(2);
    expect(activeBox([0, 2], 1)).toBe(0);
    expect(activeBox([], null)).toBeNull();
    expect(stepBox([0, 2, 5], 5, 1)).toBe(0);
    expect(stepBox([0, 2, 5], 0, -1)).toBe(5);
  });
});

describe("previews and search", () => {
  it("previews with the pokeball and never raw JSON", () => {
    expect(previewOf(chatWith(body), "u1", t)).toEqual({ icon: "pokeball", text: "preview.you: preview.poke:Splash" });
    expect(previewOf(chatWith("{"), "u1", t).text).toBe("preview.you: preview.pokeBare");
    expect(quoteText({ type: "poke", excerpt: body }, t)).toBe("preview.poke:Splash");
    expect(quoteText({ type: "poke", excerpt: body.slice(0, 20) }, t)).toBe("preview.pokeBare");
  });
  it("finds a ficha by nickname or species", () => {
    const chat = chatWith(body);
    const run = (query: string) => search({ query, kind: "all", myUuid: "u1", chats: [chat], people: [], rowsOf: () => [row(body)] });
    expect(run("splash").messages).toHaveLength(1);
    expect(run("magik").messages).toHaveLength(1);
    expect(run("pikachu").messages).toHaveLength(0);
  });
});
