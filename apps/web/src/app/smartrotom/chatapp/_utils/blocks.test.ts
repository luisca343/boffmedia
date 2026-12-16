import { describe, expect, it } from "vitest";
import type { PeopleGroup } from "../_hooks/usePeople";
import type { MsgVM } from "../_types/view";
import { latestFrom, withoutBlocked } from "./blocks";

const row = (id: number | null, uuid: string, extra: Partial<MsgVM> = {}): MsgVM => ({
  id,
  chatId: 1,
  uuid,
  type: "text",
  content: `m${id}`,
  createdAt: "2026-01-01T00:00:00Z",
  reactions: [],
  readBy: [],
  status: "sent",
  ...extra,
});

describe("latestFrom", () => {
  it("returns the newest settled message of that player", () => {
    const rows = [row(1, "a"), row(2, "b"), row(3, "a"), row(4, "b")];
    expect(latestFrom(rows, "a")?.id).toBe(3);
  });
  it("skips rows that are not server messages", () => {
    const rows = [row(1, "a"), row(null, "a"), row(5, "a", { send: "failed" }), row(6, "a", { type: "system" }), row(7, "a", { type: "call" })];
    expect(latestFrom(rows, "a")?.id).toBe(1);
  });
  it("is null when the player wrote nothing loaded", () => {
    expect(latestFrom([row(1, "b")], "a")).toBeNull();
    expect(latestFrom([], "a")).toBeNull();
  });
});

describe("withoutBlocked", () => {
  const groups: PeopleGroup[] = [
    { id: "ingame", count: 1, people: [{ uuid: "a", username: "A", presence: "ingame" }] },
    {
      id: "online",
      count: 2,
      people: [
        { uuid: "b", username: "B", presence: "online" },
        { uuid: "c", username: "C", presence: "online" },
      ],
    },
  ];
  it("drops blocked players, fixes counts and removes empty groups", () => {
    const out = withoutBlocked(groups, new Set(["a", "b"]));
    expect(out).toHaveLength(1);
    expect(out[0].id).toBe("online");
    expect(out[0].count).toBe(1);
    expect(out[0].people.map((p) => p.uuid)).toEqual(["c"]);
  });
  it("leaves everything when nobody is blocked", () => {
    expect(withoutBlocked(groups, new Set())).toEqual(groups);
  });
});
