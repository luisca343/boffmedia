import type { MeetAnswers, ReplyQuote } from "@boffmedia/shared";
import type { MessageStatus, MsgVM, Reaction } from "../_types/view";
import { dayKey } from "./format";

/** Messages per page: `chat.messages` holds the last 50 and `GET messages` pages by 50. */
export const PAGE_SIZE = 50;
/** Two bubbles from the same sender join into one run when closer than this. */
export const RUN_GAP_MS = 5 * 60_000;

let seq = 0;
/** Key of an own message that has no server id yet. */
export const newClientKey = () => `tmp:${++seq}`;
/** Today's screens need a numeric id on optimistic rows: a negative one never collides with a server id. */
export const tempId = (clientKey: string) => -Number(clientKey.slice(4));

/** Stable key of a row: the clientKey (kept after reconciliation) or the server id. */
export const keyOf = (m: Pick<MsgVM, "id" | "clientKey">): string => m.clientKey ?? String(m.id);

/** Server rows come as ChatMessage ({content,createdAt}), RotomMessage ({text,date}) or a socket payload. */
export interface RawMessage {
  id: number;
  type?: string | null;
  content?: string;
  text?: string;
  createdAt?: string | Date;
  date?: string | Date;
  uuid?: string | null;
  reactions?: Reaction[];
  status?: MessageStatus;
  readBy?: string[];
  editedAt?: string | null;
  replyTo?: ReplyQuote | null;
  answers?: MeetAnswers;
}

export function toMsg(chatId: number, raw: RawMessage): MsgVM {
  const at = raw.createdAt ?? raw.date ?? new Date();
  return {
    id: raw.id,
    chatId,
    uuid: raw.uuid ?? "",
    type: raw.type || "text",
    content: raw.content ?? raw.text ?? "",
    createdAt: new Date(at).toISOString(),
    reactions: raw.reactions ?? [],
    readBy: raw.readBy ?? [],
    status: raw.status ?? "sent",
    editedAt: raw.editedAt ?? null,
    replyTo: raw.replyTo ?? null,
    // Only when present: a merge must not wipe the answers a row already has.
    ...(raw.answers ? { answers: raw.answers } : {}),
  };
}

/** Server rows by id first (ascending), own rows still waiting for an id after them in send order. */
export function sortRows(rows: MsgVM[]): MsgVM[] {
  const server = rows.filter((r) => r.id != null && r.id > 0).sort((a, b) => a.id! - b.id!);
  const temps = rows.filter((r) => r.id == null || r.id <= 0);
  return [...server, ...temps];
}

/** Adds incoming server rows; a row with a known id updates in place (keeping its clientKey). */
export function mergeById(existing: MsgVM[], incoming: MsgVM[]): MsgVM[] {
  const byId = new Map<number, MsgVM>();
  const out: MsgVM[] = [];
  for (const r of existing) {
    out.push(r);
    if (r.id != null) byId.set(r.id, r);
  }
  for (const r of incoming) {
    if (r.id == null) continue;
    const have = byId.get(r.id);
    if (have) {
      const merged: MsgVM = { ...have, ...r, clientKey: have.clientKey ?? r.clientKey, send: undefined };
      out[out.indexOf(have)] = merged;
      byId.set(r.id, merged);
    } else {
      out.push(r);
      byId.set(r.id, r);
    }
  }
  return sortRows(out);
}

/**
 * The POST answered: the temp row becomes the server row (same clientKey, so no remount).
 * If the socket (or a refetch) already delivered that id, the temp row is dropped instead.
 */
export function reconcile(rows: MsgVM[], clientKey: string, server: MsgVM): MsgVM[] {
  const temp = rows.find((r) => r.clientKey === clientKey && r.id == null);
  if (!temp) return mergeById(rows, [server]);
  const twin = rows.find((r) => r.id === server.id);
  if (twin) return mergeById(rows.filter((r) => r !== temp), [server]);
  return sortRows(rows.map((r) => (r === temp ? { ...server, clientKey, send: undefined, replyTo: server.replyTo ?? temp.replyTo } : r)));
}

/** Kinds that render as a bubble; system lines and call cards break a run. */
export const isBubble = (type: string) => type !== "system" && type !== "call";

export type RunPos = "first" | "mid" | "last" | "solo";

/**
 * Position of each row inside its run of consecutive bubbles from one sender (same day, under 5 minutes
 * apart). `breakBefore` (the unread separator's row key) always starts a new run. Non-bubbles get "solo".
 */
export function runs(rows: MsgVM[], breakBefore: string | null = null): RunPos[] {
  const joins = (a: MsgVM | undefined, b: MsgVM | undefined) =>
    !!a &&
    !!b &&
    isBubble(a.type) &&
    isBubble(b.type) &&
    a.uuid === b.uuid &&
    dayKey(a.createdAt) === dayKey(b.createdAt) &&
    Math.abs(new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) < RUN_GAP_MS &&
    keyOf(b) !== breakBefore;
  return rows.map((m, i) => {
    if (!isBubble(m.type)) return "solo";
    const first = !joins(rows[i - 1], m);
    const last = !joins(m, rows[i + 1]);
    return first && last ? "solo" : first ? "first" : last ? "last" : "mid";
  });
}

export interface DayGroup {
  key: string;
  /** createdAt of the first row, for the day pill. */
  date: string;
  rows: MsgVM[];
}

export function dayGroups(rows: MsgVM[]): DayGroup[] {
  const out: DayGroup[] = [];
  for (const r of rows) {
    const key = dayKey(r.createdAt);
    const last = out[out.length - 1];
    if (last && last.key === key) last.rows.push(r);
    else out.push({ key, date: r.createdAt, rows: [r] });
  }
  return out;
}

/**
 * Key of the row the "Mensajes nuevos" separator goes before: the `unread`-th newest message that is
 * not mine among the loaded rows (the oldest loaded row when more are unread than loaded).
 */
export function firstUnread(rows: MsgVM[], unread: number, myUuid: string): string | null {
  if (unread <= 0) return null;
  let seen = 0;
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r.uuid === myUuid || !isBubble(r.type)) continue;
    if (++seen === unread) return keyOf(r);
  }
  return seen > 0 ? keyOf(rows.find((r) => r.uuid !== myUuid && isBubble(r.type))!) : null;
}

export interface SeenInfo {
  key: string;
  /** Who read it: heads for "Visto por N", or the single peer in a DM. */
  readBy: string[];
}

/** My newest bubble that someone read; null when none (or in the saved-messages chat). */
export function lastSeen(rows: MsgVM[], myUuid: string, saved = false): SeenInfo | null {
  if (saved) return null;
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r.uuid !== myUuid || !isBubble(r.type) || r.id == null) continue;
    return r.readBy.length > 0 ? { key: keyOf(r), readBy: r.readBy } : null;
  }
  return null;
}

/** Adds one reader to a message (chat:read). */
export function addReader(rows: MsgVM[], messageId: number, uuid: string): MsgVM[] {
  return rows.map((r) =>
    r.id === messageId && !r.readBy.includes(uuid) ? { ...r, readBy: [...r.readBy, uuid], status: "read" as const } : r,
  );
}

export function toggleReaction(reactions: Reaction[], emoji: string, uuid: string): Reaction[] {
  const next = reactions.map((r) => ({ ...r, by: [...r.by] }));
  const have = next.find((r) => r.emoji === emoji);
  if (have) have.by = have.by.includes(uuid) ? have.by.filter((u) => u !== uuid) : [...have.by, uuid];
  else next.push({ emoji, by: [uuid] });
  return next.filter((r) => r.by.length > 0);
}
