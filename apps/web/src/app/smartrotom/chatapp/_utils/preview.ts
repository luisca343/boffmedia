import type { IconName } from "../_components/ui";
import type { ChatVM } from "../_types/view";
import { isGroupLike, lastMessage, memberName } from "./chat";
import { callMinutes, isKnownKind } from "./messageContent";
import { parseMeet } from "./meet";
import { formatYen, parseMoney } from "./money";
import { parsePoke, pokeName } from "./poke";
import { isGovernmentSpeaker, parseAnnouncement } from "./megafonia";
import { systemLineText } from "./systemLine";

export interface Preview {
  icon?: IconName;
  text: string;
}

const TYPE_ICONS: Record<string, IconName> = {
  image: "image",
  sticker: "sticker",
  document: "file",
  waypoint: "mappin",
  video: "play",
  audio: "volume",
  meet: "calendar",
  poke: "pokeball",
  money: "coin",
};

const TYPE_KEYS: Record<string, string> = {
  image: "preview.photo",
  sticker: "preview.sticker",
  document: "preview.document",
  waypoint: "preview.location",
  video: "preview.video",
  audio: "preview.voiceNote",
};

/** One-line inbox preview of a chat's most recent message. */
export function previewOf(chat: ChatVM, myUuid: string, t: (key: string, values?: Record<string, string | number | Date>) => string, locale = "es"): Preview {
  const m = lastMessage(chat);
  if (!m) return { text: t("preview.noMessages") };

  const mine = m.uuid === myUuid;
  const prefix = mine ? `${t("preview.you")}: ` : isGroupLike(chat.type) && m.type !== "system" ? `${memberName(chat, m.uuid)}: ` : "";

  if (m.type === "text" || m.type === "chat" || m.type === "emoji") return { text: prefix + m.content };
  if (m.type === "system") {
    const name = (uuid: string) => (uuid === myUuid ? t("info.you") : chat.members.find((x) => x.uuid === uuid)?.username || t("system.someone"));
    const line = systemLineText(m.content, myUuid, name);
    return { text: line ? t(`system.${line.key}`, line.values) : m.content };
  }
  if (m.type === "announcement") {
    const a = parseAnnouncement(m.content);
    if (!a.text) return { icon: "megaphone", text: t("preview.unsupported") };
    return { icon: "megaphone", text: a.speaker && !isGovernmentSpeaker(a.speaker) ? `${a.speaker}: ${a.text}` : a.text };
  }
  if (m.type === "call") {
    const min = callMinutes(m.content);
    return { icon: "phone", text: min > 0 ? t("preview.callDuration", { min }) : t("preview.callMissed") };
  }
  if (m.type === "meet") {
    const title = parseMeet(m.content)?.title;
    return { icon: "calendar", text: prefix + (title ? t("preview.meet", { title }) : t("preview.meetBare")) };
  }
  if (m.type === "money") {
    const d = parseMoney(m.content);
    return { icon: "coin", text: prefix + (d ? formatYen(d.amount, locale) : t("preview.moneyBare")) };
  }
  if (m.type === "poke") {
    const d = parsePoke(m.content);
    return { icon: "pokeball", text: prefix + (d ? t("preview.poke", { name: pokeName(d) }) : t("preview.pokeBare")) };
  }
  if (!isKnownKind(m.type)) return { text: prefix + t("preview.unsupported") };
  const key = TYPE_KEYS[m.type];
  const icon = TYPE_ICONS[m.type];
  if (key) return { icon, text: prefix + t(key) };
  return { text: prefix + t("preview.message") };
}
