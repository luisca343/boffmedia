import { describe, expect, it } from "vitest";
import { buildDocument, buildImage, buildSticker, buildText, buildWaypoint, isEmojiOnly, youTubeId } from "./payloads";

describe("buildText", () => {
  it("ignores blank input and trims", () => {
    expect(buildText("   ")).toBeNull();
    expect(buildText("  hola ")).toMatchObject({ type: "text", content: "hola", message: "hola" });
  });

  it("marks emoji-only text as emoji", () => {
    expect(buildText("🔥🔥")?.type).toBe("emoji");
    expect(buildText("🔥 vamos")?.type).toBe("text");
    expect(isEmojiOnly("")).toBe(false);
  });

  it("turns a YouTube link into a video card", () => {
    const out = buildText("https://youtu.be/abc123", "Vídeo");
    expect(out?.type).toBe("video");
    expect(JSON.parse(out!.content)).toEqual({ videoId: "abc123", url: "https://youtu.be/abc123", title: "Vídeo" });
    expect(out!.message).toBe(out!.content);
  });
});

describe("youTubeId", () => {
  it.each([
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ?si=x", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/shorts/Zx12_abc", "Zx12_abc"],
  ])("%s", (url, id) => expect(youTubeId(url)).toBe(id));

  it("is null for other links", () => expect(youTubeId("https://example.com/watch?v=1")).toBeNull());
});

describe("builders", () => {
  it("document uses the documentId spelling Notas stores", () => {
    const out = buildDocument({ id: "42", title: "Mi nota", content: "" });
    expect(JSON.parse(out.content)).toEqual({ documentId: 42, title: "Mi nota", content: "" });
    expect(out.type).toBe("document");
  });

  it("sticker keeps the path verbatim", () => {
    expect(buildSticker("/a/b.webp")).toMatchObject({ type: "sticker", content: "/a/b.webp", message: "/a/b.webp" });
  });

  it("waypoint serialises the point", () => {
    const out = buildWaypoint({ name: "Faro", x: 1, y: 2, z: -3 });
    expect(JSON.parse(out.message)).toEqual({ name: "Faro", x: 1, y: 2, z: -3 });
  });

  it("image sends the screenshot but shows the stored shape", () => {
    const shot = { id: "s1", image: "data:img", timestamp: 5 } as never;
    const out = buildImage(shot, "mira");
    expect(JSON.parse(out.content)).toMatchObject({ imageUrl: "data:img", meta: { id: "s1", caption: "mira" } });
    expect(JSON.parse(out.message)).toMatchObject({ caption: "mira", screenshot: { id: "s1" } });
  });
});
