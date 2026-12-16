import { describe, expect, it } from "vitest";
import { JUMP_MAX_PAGES, loadUntil, quoteOf, quoteText } from "./quote";

const t = (key: string) => `[${key}]`;

describe("quoteText", () => {
  it("shows text and emoji as they are", () => {
    expect(quoteText({ type: "text", excerpt: "hola" }, t)).toBe("hola");
    expect(quoteText({ type: "emoji", excerpt: "🔥" }, t)).toBe("🔥");
    expect(quoteText({ excerpt: "sin tipo" }, t)).toBe("sin tipo");
  });
  it("reads the caption, name or title of a card when the JSON parses", () => {
    expect(quoteText({ type: "image", excerpt: JSON.stringify({ imageUrl: "u", meta: { caption: "Mira" } }) }, t)).toBe("Mira");
    expect(quoteText({ type: "waypoint", excerpt: JSON.stringify({ name: "Base" }) }, t)).toBe("Base");
    expect(quoteText({ type: "document", excerpt: JSON.stringify({ documentId: 3, title: "Plan" }) }, t)).toBe("Plan");
  });
  it("falls back to the kind label when the excerpt is cut or empty", () => {
    expect(quoteText({ type: "image", excerpt: '{"imageUrl":"http://x' }, t)).toBe("[preview.photo]");
    expect(quoteText({ type: "waypoint", excerpt: "{" }, t)).toBe("[preview.location]");
    expect(quoteText({ type: "document", excerpt: "{" }, t)).toBe("[preview.document]");
    expect(quoteText({ type: "sticker", excerpt: "/s.png" }, t)).toBe("[preview.sticker]");
    expect(quoteText({ type: "video", excerpt: "{}" }, t)).toBe("[preview.video]");
  });
  it("never shows the raw content of an unknown kind", () => {
    expect(quoteText({ type: "hologram", excerpt: "raw" }, t)).toBe("[preview.unsupported]");
  });
});

describe("quoteOf", () => {
  it("cuts the excerpt at 300 characters like the server", () => {
    const q = quoteOf({ id: 4, uuid: "u", type: "text", content: "a".repeat(400) });
    expect(q).toMatchObject({ id: 4, senderUuid: "u", type: "text" });
    expect(q.excerpt).toHaveLength(300);
  });
});

describe("loadUntil", () => {
  const run = (found: number, start: number, max?: number) => {
    let pages = 0;
    const r = loadUntil(
      () => pages >= found,
      async () => {
        pages++;
        return true;
      },
      () => pages >= start,
      max,
    );
    return r.then((res) => ({ res, pages }));
  };
  it("finds it already loaded without loading", async () => {
    expect(await run(0, 99)).toEqual({ res: "found", pages: 0 });
  });
  it("loads pages until found", async () => {
    expect(await run(3, 99)).toEqual({ res: "found", pages: 3 });
  });
  it("stops at the start of the chat", async () => {
    expect(await run(99, 2)).toEqual({ res: "start", pages: 2 });
  });
  it("stops after 10 pages", async () => {
    expect(await run(99, 99)).toEqual({ res: "limit", pages: JUMP_MAX_PAGES });
  });
  it("reports a failed page", async () => {
    const res = await loadUntil(() => false, async () => false, () => false);
    expect(res).toBe("failed");
  });
});
