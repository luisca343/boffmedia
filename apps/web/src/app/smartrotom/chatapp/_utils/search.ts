import type { ChatVM, MsgVM } from "../_types/view";
import { CHAT_TYPE } from "../_types/view";
import { chatTitle } from "./chat";
import { isMegafonia, parseAnnouncement } from "./megafonia";
import { parseMeet } from "./meet";
import { parseMoney } from "./money";
import { parsePoke, pokeName } from "./poke";
import { parseDocument, parseImage, parseVideo, parseWaypoint } from "./messageContent";

export type SearchKind = "all" | "capturas" | "lugares" | "notas" | "enlaces";
export const SEARCH_KINDS: readonly SearchKind[] = ["all", "capturas", "lugares", "notas", "enlaces"];
export const MAX_MESSAGE_HITS = 30;

export interface PersonRef {
  uuid: string;
  username: string;
}

export interface MessageHit {
  key: string;
  chatId: number;
  chatTitle: string;
  messageId: number | null;
  mine: boolean;
  uuid: string;
  type: string;
  createdAt: string;
  /** Text to show and highlight: the message, a caption, a place or note name, a link title. */
  text: string;
}

export interface SearchResults {
  chats: ChatVM[];
  /** Players with no direct chat yet. */
  people: PersonRef[];
  /** Newest first, at most MAX_MESSAGE_HITS. */
  messages: MessageHit[];
  /** Matches before the cap. */
  messageTotal: number;
  none: boolean;
}

/** Lowercase, accent-free, for matching. */
export const norm = (s: string | null | undefined) =>
  String(s ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const URL_RE = /https?:\/\/\S+/i;
const SKIPPED = new Set(["system", "call", "sticker"]);

/** Searchable text of a row, or null when the kind is not searchable. */
function textOf(m: MsgVM): string | null {
  if (SKIPPED.has(m.type)) return null;
  switch (m.type) {
    case "image": {
      const d = parseImage(m.content);
      return d ? (d.meta?.caption ?? "") : null;
    }
    case "waypoint": {
      const w = parseWaypoint(m.content);
      return w ? `${w.name} X ${w.x} Y ${w.y} Z ${w.z}` : null;
    }
    case "meet": {
      const e = parseMeet(m.content);
      return e ? `${e.title} · ${e.place.name}` : null;
    }
    case "money": {
      const d = parseMoney(m.content);
      return d ? `${d.amount} ${d.concept}`.trim() : null;
    }
    case "poke": {
      const p = parsePoke(m.content);
      return p ? `${pokeName(p)} ${p.species}` : null;
    }
    case "document":
      return parseDocument(m.content)?.title ?? null;
    case "announcement":
      return parseAnnouncement(m.content).text || null;
    case "video": {
      const v = parseVideo(m.content);
      return v ? `${v.title ?? ""} ${v.url}`.trim() : null;
    }
    default:
      return m.content;
  }
}

const KIND_OF: Record<Exclude<SearchKind, "all">, (m: MsgVM) => boolean> = {
  capturas: (m) => m.type === "image",
  lugares: (m) => m.type === "waypoint" || m.type === "meet",
  notas: (m) => m.type === "document",
  enlaces: (m) => m.type === "video" || ((m.type === "text" || m.type === "chat") && URL_RE.test(m.content)),
};

export interface SearchInput {
  query: string;
  kind: SearchKind;
  myUuid: string;
  chats: ChatVM[];
  /** Every player (Gente). */
  people: PersonRef[];
  /** Loaded rows of a chat, oldest first. */
  rowsOf: (chat: ChatVM) => MsgVM[];
}

/** Search over what is already loaded: no server call. */
export function search({ query, kind, myUuid, chats, people, rowsOf }: SearchInput): SearchResults {
  const q = norm(query.trim());
  if (!q) return { chats: [], people: [], messages: [], messageTotal: 0, none: false };

  const matchedChats = kind === "all" ? chats.filter((c) => (c.type !== CHAT_TYPE.PUBLIC || isMegafonia(c)) && norm(chatTitle(c, myUuid)).includes(q)) : [];

  const withDm = new Set<string>();
  for (const c of chats) if (c.type === CHAT_TYPE.DIRECT) for (const m of c.members) withDm.add(m.uuid);
  const matchedPeople =
    kind === "all" ? people.filter((p) => p.uuid !== myUuid && !withDm.has(p.uuid) && norm(p.username).includes(q)) : [];

  const hits: MessageHit[] = [];
  for (const c of chats) {
    if (c.type === CHAT_TYPE.PUBLIC && !isMegafonia(c)) continue;
    const title = chatTitle(c, myUuid);
    for (const m of rowsOf(c)) {
      if (kind !== "all" && !KIND_OF[kind](m)) continue;
      const text = textOf(m);
      if (text == null || !norm(text).includes(q)) continue;
      hits.push({
        key: m.clientKey ?? String(m.id),
        chatId: c.id,
        chatTitle: title,
        messageId: m.id,
        mine: m.uuid === myUuid,
        uuid: m.uuid,
        type: m.type,
        createdAt: m.createdAt,
        text,
      });
    }
  }
  hits.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    chats: matchedChats,
    people: matchedPeople,
    messages: hits.slice(0, MAX_MESSAGE_HITS),
    messageTotal: hits.length,
    none: matchedChats.length === 0 && matchedPeople.length === 0 && hits.length === 0,
  };
}
