import { describe, expect, it } from "vitest";
import type { ChatVM, MsgVM } from "../_types/view";
import { MAX_MESSAGE_HITS, norm, search } from "./search";

const ME = "me";
let n = 0;
const msg = (chatId: number, type: string, content: string, uuid = "p", min = 0): MsgVM => ({
  id: ++n,
  chatId,
  uuid,
  type,
  content,
  createdAt: new Date(2026, 0, 1, 10, min).toISOString(),
  reactions: [],
  readBy: [],
  status: "sent",
});
const chat = (id: number, type: number, name: string, members: string[]): ChatVM =>
  ({ id, type, name, members: members.map((u) => ({ uuid: u, username: u === ME ? "Yo" : `U_${u}` })), messages: [], unread: 0 }) as unknown as ChatVM;

const dm = chat(1, 2, "x", [ME, "ham"]);
const group = chat(2, 3, "Gremio Aventureros", [ME, "kam", "yin"]);
const mega = chat(3, 0, "Megafonía", []);
const saved = chat(4, 1, "Mensajes guardados", [ME]);
const all = [dm, group, mega, saved];
const rows: Record<number, MsgVM[]> = {
  1: [msg(1, "text", "¿Llegas antes del puente?", "ham")],
  2: [
    msg(2, "text", "Quedada en el faro", "kam", 1),
    msg(2, "waypoint", JSON.stringify({ name: "Faro de Wingull", x: 10, y: 64, z: -20 }), "kam", 2),
    msg(2, "image", JSON.stringify({ imageUrl: "u", meta: { id: "1", timestamp: 1, caption: "El faro al atardecer" } }), "yin", 3),
    msg(2, "document", JSON.stringify({ documentId: 5, title: "Ruta del faro" }), ME, 4),
    msg(2, "video", JSON.stringify({ videoId: "a", url: "https://youtu.be/a", title: "Faro en vídeo" }), "yin", 5),
    msg(2, "system", "Grupo creado", "kam"),
    msg(2, "sticker", "/stickers/faro.webp", "kam"),
  ],
  3: [msg(3, "text", "faro anuncio")],
  4: [msg(4, "text", "mi nota faro", ME, 6)],
};
const base = { myUuid: ME, chats: all, people: [{ uuid: ME, username: "Yo" }, { uuid: "ham", username: "Hammer" }, { uuid: "kam", username: "SrKamina" }, { uuid: "fic", username: "ProfesorFicus" }], rowsOf: (c: ChatVM) => rows[c.id] ?? [] };

describe("search announcements", () => {
  const ann = { ...chat(5, 0, "Megafonía", []), description: "megafonia" } as ChatVM;
  const post = msg(5, "announcement", JSON.stringify({ speaker: "Gobierno de Teras", text: "Evento en el faro" }), "gob");
  const bad = msg(5, "announcement", "{roto", "gob", 1);
  const run = (query: string) => search({ ...base, chats: [...all, ann], rowsOf: (c) => (c.id === 5 ? [post, bad] : (rows[c.id] ?? [])), query, kind: "all" });

  it("matches the text of an announcement, never its JSON", () => {
    const hits = run("evento").messages;
    expect(hits.map((h) => h.text)).toEqual(["Evento en el faro"]);
    expect(run("speaker").messages).toHaveLength(0);
  });
  it("finds the Megafonía chat by title", () => {
    expect(run("megafon").chats.map((c) => c.id)).toEqual([5]);
  });
});

describe("search", () => {
  it("is empty for a blank query", () => {
    expect(search({ ...base, query: "  ", kind: "all" }).none).toBe(false);
    expect(search({ ...base, query: "", kind: "all" }).messages).toHaveLength(0);
  });

  it("finds chats by title, ignoring accents and case, and never the public channel", () => {
    expect(search({ ...base, query: "AVENTUREROS", kind: "all" }).chats.map((c) => c.id)).toEqual([2]);
    expect(search({ ...base, query: "megafon", kind: "all" }).chats).toHaveLength(0);
    expect(search({ ...base, query: "u_ham", kind: "all" }).chats.map((c) => c.id)).toEqual([1]);
  });

  it("lists only players with no direct chat yet", () => {
    const r = search({ ...base, query: "r", kind: "all" });
    expect(r.people.map((p) => p.uuid)).toEqual(["kam", "fic"]);
    expect(r.people.some((p) => p.uuid === "ham")).toBe(false);
  });

  it("matches messages by text, caption, place, note and link, newest first, skipping system and stickers", () => {
    const r = search({ ...base, query: "faro", kind: "all" });
    expect(r.messages.map((m) => m.type)).toEqual(["text", "video", "document", "image", "waypoint", "text"]);
    expect(r.messages.every((m) => m.type !== "system" && m.type !== "sticker")).toBe(true);
    expect(r.messages.some((m) => m.chatId === 3)).toBe(false);
    expect(r.messageTotal).toBe(r.messages.length);
  });

  it("kind chips narrow to one kind and hide chats and people", () => {
    const cap = search({ ...base, query: "faro", kind: "capturas" });
    expect(cap.messages.map((m) => m.type)).toEqual(["image"]);
    expect(cap.chats).toHaveLength(0);
    expect(search({ ...base, query: "faro", kind: "lugares" }).messages.map((m) => m.type)).toEqual(["waypoint"]);
    expect(search({ ...base, query: "faro", kind: "notas" }).messages.map((m) => m.type)).toEqual(["document"]);
    expect(search({ ...base, query: "faro", kind: "enlaces" }).messages.map((m) => m.type)).toEqual(["video"]);
  });

  it("finds a place by coordinates", () => {
    expect(search({ ...base, query: "z -20", kind: "lugares" }).messages).toHaveLength(1);
  });

  it("caps messages at 30 but reports the total", () => {
    const many = Array.from({ length: 45 }, (_, i) => msg(2, "text", `faro ${i}`, "kam", i));
    const r = search({ ...base, query: "faro", kind: "all", rowsOf: (c) => (c.id === 2 ? many : []) });
    expect(r.messages).toHaveLength(MAX_MESSAGE_HITS);
    expect(r.messageTotal).toBe(45);
  });

  it("reports none when nothing matches", () => {
    expect(search({ ...base, query: "zzzz", kind: "all" }).none).toBe(true);
  });

  it("matches a Quedada by title and place name, never raw JSON", () => {
    const meet = msg(2, "meet", JSON.stringify({ title: "Subida al atardecer", startsAt: "2026-12-16T20:00:00.000Z", place: { name: "Mirador norte", x: 1, y: 2, z: 3, dimension: "minecraft:overworld" } }), "kam");
    const rowsOf = (c: ChatVM) => (c.id === 2 ? [meet] : []);
    expect(search({ ...base, query: "atardecer", kind: "all", rowsOf }).messages[0].text).toBe("Subida al atardecer · Mirador norte");
    expect(search({ ...base, query: "mirador", kind: "lugares", rowsOf }).messages).toHaveLength(1);
    expect(search({ ...base, query: "startsAt", kind: "all", rowsOf }).messages).toHaveLength(0);
  });

  it("norm strips accents", () => expect(norm("Megafonía")).toBe("megafonia"));
});
