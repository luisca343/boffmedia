import { CHAT_TYPE, type ChatVM } from "../_types/view";

/** `description` of the type-0 chat the server keeps for Gobierno's announcements. */
export const MEGAFONIA_KEY = "megafonia";

/** The Megafonía channel: the public chat (type 0) the server marks with its key. Other type-0 chats stay hidden. */
export const isMegafonia = (chat: Pick<ChatVM, "type" | "description"> | null | undefined): boolean =>
  !!chat && chat.type === CHAT_TYPE.PUBLIC && chat.description === MEGAFONIA_KEY;

export interface Announcement {
  /** Who published it; empty when the row carries no speaker. */
  speaker: string;
  /** Empty when the content cannot be read. */
  text: string;
}

const DEFAULT_SPEAKER = /^\s*(gobierno(\s+de\s+teras)?)?\s*$/i;

/** True when the speaker is Gobierno itself (or missing), so the card shows its own heading. */
export const isGovernmentSpeaker = (speaker: string) => DEFAULT_SPEAKER.test(speaker);

/**
 * Reads an announcement's content (`{"speaker","text"}`). Malformed JSON never reaches the screen:
 * plain text is shown as is, anything that looks like JSON yields an empty text.
 */
export function parseAnnouncement(content: string): Announcement {
  try {
    const raw = JSON.parse(content) as unknown;
    if (raw && typeof raw === "object") {
      const o = raw as { speaker?: unknown; text?: unknown };
      return { speaker: typeof o.speaker === "string" ? o.speaker.trim() : "", text: typeof o.text === "string" ? o.text.trim() : "" };
    }
    return { speaker: "", text: typeof raw === "string" ? raw.trim() : "" };
  } catch {
    const s = content.trim();
    return { speaker: "", text: /^[{[]/.test(s) ? "" : s };
  }
}
