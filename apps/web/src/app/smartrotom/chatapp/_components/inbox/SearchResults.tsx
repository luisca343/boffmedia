"use client";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { ChatVM } from "../../_types/view";
import { memberName } from "../../_utils/chat";
import { listStamp } from "../../_utils/format";
import type { MessageHit, SearchResults as Results } from "../../_utils/search";
import { selectPresence, usePresenceStore } from "../../_stores/usePresenceStore";
import { ChatAv, Ic, PlayerAv, type IconName } from "../ui";

const HIT_ICON: Record<string, IconName> = { image: "image", waypoint: "mappin", meet: "calendar", poke: "pokeball", money: "coin", document: "note", video: "play", announcement: "megaphone" };

function PersonHit({ uuid, name, onOpen }: { uuid: string; name: string; onOpen: () => void }) {
  const t = useTranslations("chatapp");
  const presence = usePresenceStore(selectPresence(uuid));
  return (
    <button type="button" className="prow" onClick={onOpen}>
      <PlayerAv uuid={uuid} size="s36" name="" />
      <span className="nm">{name}</span>
      <span className={cn("pw", presence === "ingame" ? "game" : presence === "online" ? "web" : "")}>{t(`people.status.${presence}`)}</span>
    </button>
  );
}

/**
 * Grouped results of the inbox search: Chats, Gente (no direct chat yet) and Mensajes. It reads only
 * what is loaded, says so, and offers «Cargar anteriores» for the chat that is open.
 */
export function SearchResults({
  results,
  chats,
  myUuid,
  chatTitleOf,
  onOpenChat,
  onOpenPerson,
  onOpenHit,
  canLoadOlder,
  loadingOlder,
  onLoadOlder,
}: {
  results: Results;
  chats: ChatVM[];
  myUuid: string;
  chatTitleOf: (chat: ChatVM) => string;
  onOpenChat: (chat: ChatVM) => void;
  onOpenPerson: (uuid: string, name: string) => void;
  onOpenHit: (hit: MessageHit) => void;
  canLoadOlder: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
}) {
  const t = useTranslations("chatapp");
  const locale = useLocale();
  const whoOf = (h: MessageHit) => {
    if (h.type === "announcement") return t("announcement.from");
    if (h.mine) return t("search.you");
    const chat = chats.find((c) => c.id === h.chatId);
    return chat ? memberName(chat, h.uuid) : "";
  };

  return (
    <>
      <p className="note" style={{ padding: "8px 12px 0" }}>
        {t("search.loadedOnly")}
      </p>
      {canLoadOlder && (
        <div style={{ padding: "8px 12px 0" }}>
          <button type="button" className="btn sm" disabled={loadingOlder} onClick={onLoadOlder}>
            {loadingOlder && <span className="spin" />}
            {t("search.loadOlder")}
          </button>
        </div>
      )}
      {results.chats.length > 0 && (
        <>
          <div className="sec">{t("search.chats")}</div>
          {results.chats.map((c) => (
            <button key={c.id} type="button" className="prow" onClick={() => onOpenChat(c)}>
              <ChatAv chat={c} myUuid={myUuid} size="s36" />
              <span className="nm">{chatTitleOf(c)}</span>
            </button>
          ))}
        </>
      )}
      {results.people.length > 0 && (
        <>
          <div className="sec">{t("search.people")}</div>
          {results.people.map((p) => (
            <PersonHit key={p.uuid} uuid={p.uuid} name={p.username} onOpen={() => onOpenPerson(p.uuid, p.username)} />
          ))}
        </>
      )}
      {results.messages.length > 0 && (
        <>
          <div className="sec">
            {t("search.messages")} <span className="n">{results.messageTotal}</span>
          </div>
          {results.messages.map((h) => (
            <button key={`${h.chatId}:${h.key}`} type="button" className="res" onClick={() => onOpenHit(h)}>
              <span className="gl">
                <Ic name={HIT_ICON[h.type] ?? "message"} className="s" />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="who">
                  <b>{h.chatTitle}</b>
                  <span>
                    {whoOf(h)} · {listStamp(h.createdAt, t, locale)}
                  </span>
                </span>
                <span className="sn">{h.text}</span>
              </span>
            </button>
          ))}
        </>
      )}
      {results.none && (
        <div className="empty">
          <span className="glyph">
            <Ic name="search" />
          </span>
          <h3>{t("search.noneTitle")}</h3>
          <p>{t("search.noneBody")}</p>
        </div>
      )}
    </>
  );
}
