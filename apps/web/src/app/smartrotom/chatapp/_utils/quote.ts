import type { MsgVM } from "../_types/view";
import { parseMeet } from "./meet";
import { formatYen, parseMoney } from "./money";
import { parsePoke, pokeName } from "./poke";
import { isKnownKind, parseDocument, parseImage, parseWaypoint } from "./messageContent";

type T = (key: string, values?: Record<string, string | number | Date>) => string;

/** What the server keeps of a quoted message: its raw content (first 300 chars) and kind. */
export interface QuoteSource {
  type?: string | null;
  excerpt?: string;
}

const LABELS: Record<string, string> = {
  image: "preview.photo",
  sticker: "preview.sticker",
  document: "preview.document",
  waypoint: "preview.location",
  video: "preview.video",
  audio: "preview.voiceNote",
  call: "preview.message",
};

/**
 * One line of text for a quoted or replied-to message. Text and emoji show as they are; a capture,
 * place or note shows its caption, name or title when the JSON still parses (the excerpt is cut at 300
 * characters) and the kind's label otherwise. Unknown kinds never show raw content.
 */
export function quoteText({ type, excerpt = "" }: QuoteSource, t: T, locale = "es"): string {
  const kind = type || "text";
  if (kind === "text" || kind === "chat" || kind === "emoji" || kind === "system") return excerpt;
  if (!isKnownKind(kind)) return t("preview.unsupported");
  if (kind === "image") return parseImage(excerpt)?.meta?.caption || t(LABELS.image);
  if (kind === "waypoint") return parseWaypoint(excerpt)?.name || t(LABELS.waypoint);
  if (kind === "meet") {
    const title = parseMeet(excerpt)?.title;
    return title ? t("preview.meet", { title }) : t("preview.meetBare");
  }
  if (kind === "money") {
    const d = parseMoney(excerpt);
    return d ? formatYen(d.amount, locale) : t("preview.moneyBare");
  }
  if (kind === "poke") {
    const d = parsePoke(excerpt);
    return d ? t("preview.poke", { name: pokeName(d) }) : t("preview.pokeBare");
  }
  if (kind === "document") return parseDocument(excerpt)?.title || t(LABELS.document);
  return t(LABELS[kind] ?? "preview.message");
}

/** The quote a reply sends along, built from the loaded row (what the server will store as `replyTo`). */
export function quoteOf(row: Pick<MsgVM, "id" | "uuid" | "type" | "content">): NonNullable<MsgVM["replyTo"]> {
  return { id: row.id ?? 0, senderUuid: row.uuid, type: row.type, excerpt: row.content.slice(0, 300) };
}

export type JumpResult = "found" | "start" | "limit" | "failed";

/** Pages of history a jump to a quoted message may load before giving up. */
export const JUMP_MAX_PAGES = 10;

/**
 * Loads older pages until `has()` is true. `loadPage` resolves true when a page was loaded and false
 * when it failed or there was nothing to load; `atStart()` tells the two apart.
 */
export async function loadUntil(
  has: () => boolean,
  loadPage: () => Promise<boolean>,
  atStart: () => boolean,
  maxPages = JUMP_MAX_PAGES,
): Promise<JumpResult> {
  for (let n = 0; ; n++) {
    if (has()) return "found";
    if (atStart()) return "start";
    if (n >= maxPages) return "limit";
    if (!(await loadPage())) return has() ? "found" : atStart() ? "start" : "failed";
  }
}
