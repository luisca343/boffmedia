import { describe, expect, it } from "vitest";
import { parseSystemLine, systemLineText } from "./systemLine";

const nameOf = (u: string) => ({ me: "Yo", kam: "Kamila", yin: "Yin" })[u] ?? "alguien";
const json = (o: object) => JSON.stringify(o);

describe("parseSystemLine", () => {
  it("reads every event", () => {
    expect(parseSystemLine(json({ event: "renamed", actor: "kam", name: "Nuevo" }))).toMatchObject({ event: "renamed", name: "Nuevo" });
    expect(parseSystemLine(json({ event: "left", actor: "kam" }))).toMatchObject({ event: "left" });
    expect(parseSystemLine(json({ event: "promoted", actor: "kam", target: "yin" }))).toMatchObject({ target: "yin" });
  });

  it("returns null for free text, bad JSON, unknown events and missing fields", () => {
    expect(parseSystemLine("Grupo creado")).toBeNull();
    expect(parseSystemLine("{oops")).toBeNull();
    expect(parseSystemLine(json({ event: "exploded", actor: "kam" }))).toBeNull();
    expect(parseSystemLine(json({ event: "added", actor: "kam" }))).toBeNull();
    expect(parseSystemLine(json({ event: "renamed", actor: "kam" }))).toBeNull();
    expect(parseSystemLine(json({ event: "left" }))).toBeNull();
    expect(parseSystemLine("null")).toBeNull();
  });
});

describe("systemLineText", () => {
  it("picks the me / you / other form", () => {
    expect(systemLineText(json({ event: "added", actor: "me", target: "kam" }), "me", nameOf)).toEqual({
      key: "added.me",
      values: { actor: "Yo", target: "Kamila", name: "" },
    });
    expect(systemLineText(json({ event: "added", actor: "kam", target: "me" }), "me", nameOf)?.key).toBe("added.you");
    expect(systemLineText(json({ event: "removed", actor: "kam", target: "yin" }), "me", nameOf)?.key).toBe("removed.other");
    expect(systemLineText(json({ event: "demoted", actor: "kam", target: "yin" }), "me", nameOf)?.key).toBe("demoted.other");
  });

  it("carries the new name and falls back to null on old content", () => {
    expect(systemLineText(json({ event: "renamed", actor: "kam", name: "Gremio" }), "me", nameOf)).toEqual({
      key: "renamed.other",
      values: { actor: "Kamila", target: "", name: "Gremio" },
    });
    expect(systemLineText("Has creado el grupo", "me", nameOf)).toBeNull();
  });
});
