import type {
  ImageMessageData,
  VideoMessageData,
  DocumentMessageData,
  WaypointMessageData,
  CallMessageData,
} from "../_types/Chat";

function tryJson<T>(content: string): T | null {
  try {
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}

export const parseImage = (content: string) => tryJson<ImageMessageData>(content);
export const parseVideo = (content: string) => tryJson<VideoMessageData>(content);
/** Notas stores `{ documentId, title, content }`; `id` is read defensively for older rows. */
export function parseDocument(content: string): DocumentMessageData | null {
  const raw = tryJson<Partial<DocumentMessageData> & { id?: number | string }>(content);
  if (!raw || typeof raw !== "object") return null;
  const documentId = raw.documentId ?? (raw.id != null ? Number(raw.id) : undefined);
  if (documentId == null || Number.isNaN(documentId)) return null;
  return { ...raw, documentId, title: raw.title ?? "" } as DocumentMessageData;
}
export const parseWaypoint = (content: string) => tryJson<WaypointMessageData>(content);

/** Message kinds the thread can render. Anything else is shown as unsupported, never as raw text. */
export const KNOWN_KINDS = ["text", "emoji", "chat", "system", "sticker", "image", "waypoint", "document", "video", "call", "meet", "poke", "money"] as const;
export const isKnownKind = (type: string) => (KNOWN_KINDS as readonly string[]).includes(type);

/** Call payloads are either a bare duration (secs) or a JSON `{ duration, participants }`. */
export function parseCall(content: string): CallMessageData | null {
  const n = parseInt(content, 10);
  if (!Number.isNaN(n) && String(n) === content.trim()) return { duration: n };
  return tryJson<CallMessageData>(content);
}

/** Whole minutes of a call (at least 1 once it connected), 0 for a missed one. */
export function callMinutes(content: string): number {
  const d = parseCall(content)?.duration ?? 0;
  return d > 0 ? Math.max(1, Math.round(d / 60)) : 0;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}
