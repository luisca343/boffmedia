import { describe, expect, it } from "vitest";
import type { MsgVM } from "../_types/view";
import { sharedIn } from "./shared";

let n = 0;
const row = (type: string, content: string): MsgVM => ({ id: ++n, chatId: 1, uuid: "p", type, content, createdAt: new Date(2026, 0, 1).toISOString(), reactions: [], readBy: [], status: "sent" });
const meet = (name: string, x: number, z: number) => JSON.stringify({ title: "Plan", startsAt: "2026-12-16T20:00:00.000Z", place: { name, x, y: 64, z, dimension: "minecraft:overworld" } });

describe("sharedIn", () => {
  it("draws a Quedada's place beside the shared places, numbered in order", () => {
    const s = sharedIn([row("waypoint", JSON.stringify({ name: "Faro", x: 0, y: 64, z: 0 })), row("meet", meet("Mirador", 100, 50))]);
    expect(s.places.map((p) => [p.n, p.name])).toEqual([[1, "Faro"], [2, "Mirador"]]);
    expect(s.bounds).toEqual({ minX: 0, maxX: 100, minZ: 0, maxZ: 50 });
  });
  it("skips a meet that does not parse", () => {
    expect(sharedIn([row("meet", "{")]).places).toEqual([]);
  });
});
