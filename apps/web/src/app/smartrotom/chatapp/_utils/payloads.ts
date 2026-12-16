import { CreateMessageDto } from "@boffmedia/shared";
import type { Screenshot } from "@/stores/cameraGalleryStore";

/**
 * What one outgoing message looks like on both sides of the wire.
 * `content`/`type` = the optimistic row; `message`/`apiType` = the POST body.
 */
export interface Outgoing {
  type: string;
  apiType: CreateMessageDto.type;
  content: string;
  message: string;
}

const EMOJI_RE = /\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu;

export function isEmojiOnly(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  const emojis = t.match(EMOJI_RE);
  if (!emojis?.length) return false;
  return t.replace(EMOJI_RE, "").replace(/[\u200d\ufe0f\s]/g, "").trim().length === 0;
}

const YOUTUBE_PATTERNS = [
  /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([^&\n?#]+)/,
  /youtube\.com\/shorts\/([^&\n?#]+)/,
];

export function youTubeId(url: string): string | null {
  for (const p of YOUTUBE_PATTERNS) {
    const m = url.match(p);
    if (m?.[1]) return m[1];
  }
  return null;
}

export const isYouTube = (t: string) => /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)/.test(t.trim());

const same = (type: string, apiType: CreateMessageDto.type, content: string, message = content): Outgoing => ({
  type,
  apiType,
  content,
  message,
});

/** Text, emoji-only or a YouTube link (sent as a video card). Blank input gives null. */
export function buildText(raw: string, videoTitle = "YouTube"): Outgoing | null {
  const text = raw.trim();
  if (!text) return null;
  if (isYouTube(text)) {
    const id = youTubeId(text);
    if (id) return same("video", CreateMessageDto.type.VIDEO, JSON.stringify({ videoId: id, url: text, title: videoTitle }));
  }
  return isEmojiOnly(text) ? same("emoji", CreateMessageDto.type.EMOJI, text) : same("text", CreateMessageDto.type.TEXT, text);
}

export const buildSticker = (path: string): Outgoing => same("sticker", CreateMessageDto.type.STICKER, path);

export function buildWaypoint(w: { name: string; x: number; y: number; z: number; dimension?: string; color?: string }): Outgoing {
  return same("waypoint", CreateMessageDto.type.WAYPOINT, JSON.stringify(w));
}

/** Notas shares `{ documentId, title, content }`; `id` arrives as a string from the note row. */
export function buildDocument(d: { id: string; title: string; content: string }): Outgoing {
  return same("document", CreateMessageDto.type.DOCUMENT, JSON.stringify({ documentId: parseInt(d.id, 10), title: d.title, content: d.content }));
}

/**
 * Images: the POST carries `{ caption, screenshot }` (the API stores it as `{ imageUrl, meta }`);
 * the optimistic row already shows that stored shape.
 */
export function buildImage(screenshot: Screenshot, caption?: string): Outgoing {
  const optimistic = JSON.stringify({
    imageUrl: screenshot.image,
    meta: { id: screenshot.id, timestamp: screenshot.timestamp, location: screenshot.location, entities: screenshot.entities, ...(caption ? { caption } : {}) },
  });
  return { type: "image", apiType: CreateMessageDto.type.IMAGE, content: optimistic, message: JSON.stringify({ caption, screenshot }) };
}
