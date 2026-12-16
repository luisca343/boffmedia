import { describe, expect, it } from "vitest";
import type { ChatVM, MsgVM } from "../_types/view";
import { previewOf } from "./preview";
import { quoteText } from "./quote";

const t = (key: string, v?: Record<string, string | number | Date>) => (v?.title ? `${key}:${v.title}` : key);
const body = JSON.stringify({ title: "Faro", startsAt: "2026-12-16T20:00:00.000Z", place: { name: "A", x: 1, y: 2, z: 3, dimension: "minecraft:overworld" } });
const chatWith = (content: string): ChatVM => {
  const m = { id: 1, chatId: 1, uuid: "me", type: "meet", content, createdAt: new Date().toISOString() } as unknown as MsgVM;
  return { id: 1, type: 2, name: "x", members: [], messages: [m], unread: 0 } as unknown as ChatVM;
};

describe("Quedada previews", () => {
  it("shows the title, with the calendar icon", () => {
    expect(previewOf(chatWith(body), "me", t)).toEqual({ icon: "calendar", text: "preview.you: preview.meet:Faro" });
  });
  it("never shows raw JSON when the body is broken", () => {
    expect(previewOf(chatWith("{"), "me", t).text).toBe("preview.you: preview.meetBare");
  });
  it("quotes by title too", () => {
    expect(quoteText({ type: "meet", excerpt: body }, t)).toBe("preview.meet:Faro");
    expect(quoteText({ type: "meet", excerpt: body.slice(0, 20) }, t)).toBe("preview.meetBare");
  });
});
