import { describe, expect, it } from "vitest";
import type { MsgVM } from "../_types/view";
import { addReader, dayGroups, firstUnread, keyOf, lastSeen, mergeById, reconcile, runs, toMsg, toggleReaction } from "./thread";

const ME = "me";
const T0 = new Date(2026, 0, 10, 12, 0, 0).getTime();
const at = (min: number) => new Date(T0 + min * 60_000).toISOString();
const row = (id: number | null, uuid: string, min: number, over: Partial<MsgVM> = {}): MsgVM => ({
  id,
  chatId: 1,
  uuid,
  type: "text",
  content: `m${id}`,
  createdAt: at(min),
  reactions: [],
  readBy: [],
  status: "sent",
  ...over,
});

describe("mergeById / reconcile", () => {
  it("socket then POST gives one row", () => {
    const temp = row(null, ME, 0, { clientKey: "tmp:1", send: "sending" });
    const server = row(7, ME, 0);
    // the socket delivers id 7 before the POST answers
    let rows = mergeById([temp], [server]);
    expect(rows).toHaveLength(2);
    rows = reconcile(rows, "tmp:1", server);
    expect(rows.map((r) => r.id)).toEqual([7]);
  });

  it("POST then socket gives one row, keeping the clientKey", () => {
    const temp = row(null, ME, 0, { clientKey: "tmp:2", send: "sending" });
    let rows = reconcile([temp], "tmp:2", row(8, ME, 0));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 8, clientKey: "tmp:2", send: undefined });
    rows = mergeById(rows, [row(8, ME, 0, { readBy: ["x"] })]);
    expect(rows).toHaveLength(1);
    expect(rows[0].readBy).toEqual(["x"]);
    expect(keyOf(rows[0])).toBe("tmp:2");
  });

  it("merges an older page and keeps ids ascending with temps last", () => {
    const rows = mergeById([row(10, "a", 10), row(null, ME, 12, { clientKey: "tmp:3" })], [row(5, "a", 1), row(6, "a", 2)]);
    expect(rows.map((r) => r.id)).toEqual([5, 6, 10, null]);
  });

  it("a failed temp survives a refetch", () => {
    const failed = row(null, ME, 0, { clientKey: "tmp:4", send: "failed" });
    expect(mergeById([failed], [row(1, "a", -5)]).some((r) => r.send === "failed")).toBe(true);
  });
});

describe("runs", () => {
  it("joins same sender within 5 minutes and splits on sender, gap and day", () => {
    const rows = [row(1, "a", 0), row(2, "a", 2), row(3, "a", 3), row(4, "b", 4), row(5, "b", 10), row(6, "b", 11)];
    expect(runs(rows)).toEqual(["first", "mid", "last", "solo", "first", "last"]);
  });

  it("splits at a day change", () => {
    const rows = [row(1, "a", 0), row(2, "a", 60 * 24)];
    expect(runs(rows)).toEqual(["solo", "solo"]);
  });

  it("the unread separator starts a new run; system lines break runs", () => {
    const rows = [row(1, "a", 0), row(2, "a", 1), row(3, "a", 2)];
    expect(runs(rows, "3")).toEqual(["first", "last", "solo"]);
    const sys = [row(1, "a", 0), row(2, "a", 1, { type: "system" }), row(3, "a", 2)];
    expect(runs(sys)).toEqual(["solo", "solo", "solo"]);
  });
});

describe("dayGroups", () => {
  it("groups by calendar day", () => {
    const g = dayGroups([row(1, "a", 0), row(2, "a", 5), row(3, "a", 60 * 24 + 1)]);
    expect(g.map((x) => x.rows.length)).toEqual([2, 1]);
  });
});

describe("firstUnread", () => {
  const rows = [row(1, "a", 0), row(2, ME, 1), row(3, "a", 2), row(4, "a", 3)];
  it("is the unread-th newest message not mine", () => {
    expect(firstUnread(rows, 2, ME)).toBe("3");
    expect(firstUnread(rows, 3, ME)).toBe("1");
  });
  it("is the top row when more are unread than loaded, null when none", () => {
    expect(firstUnread(rows, 40, ME)).toBe("1");
    expect(firstUnread(rows, 0, ME)).toBeNull();
    expect(firstUnread([row(1, ME, 0)], 3, ME)).toBeNull();
  });
});

describe("lastSeen", () => {
  it("DM: my last message read by the peer", () => {
    const rows = [row(1, ME, 0, { readBy: ["p"] }), row(2, "p", 1), row(3, ME, 2, { readBy: ["p"] })];
    expect(lastSeen(rows, ME)).toEqual({ key: "3", readBy: ["p"] });
  });
  it("group: Visto por N from readBy; none read gives null; saved chat gives null", () => {
    const rows = [row(1, ME, 0, { readBy: ["p", "q", "r"] })];
    expect(lastSeen(rows, ME)?.readBy).toHaveLength(3);
    expect(lastSeen([row(1, ME, 0)], ME)).toBeNull();
    expect(lastSeen(rows, ME, true)).toBeNull();
  });
  it("live chat:read appends a reader once", () => {
    const rows = addReader(addReader([row(1, ME, 0)], 1, "p"), 1, "p");
    expect(rows[0].readBy).toEqual(["p"]);
    expect(rows[0].status).toBe("read");
  });
});

describe("toMsg / toggleReaction", () => {
  it("normalises RotomMessage and ChatMessage rows", () => {
    expect(toMsg(1, { id: 1, text: "hi", date: at(0), uuid: "a" })).toMatchObject({ content: "hi", type: "text", readBy: [], reactions: [] });
    expect(toMsg(1, { id: 2, content: "yo", createdAt: at(0), type: "sticker" }).type).toBe("sticker");
  });
  it("toggles my reaction on and off", () => {
    const on = toggleReaction([], "🔥", ME);
    expect(on).toEqual([{ emoji: "🔥", by: [ME] }]);
    expect(toggleReaction(on, "🔥", ME)).toEqual([]);
    expect(toggleReaction(on, "🔥", "x")[0].by).toEqual([ME, "x"]);
  });
});
