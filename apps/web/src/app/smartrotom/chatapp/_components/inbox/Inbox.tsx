"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useGetAllUsers } from "@/hooks/users/useGetAllUsers";
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../../_types/view";
import type { useChatList } from "../../_hooks/useChatList";
import { useTypingChatIds } from "../../_hooks/useChatSocket";
import { usePresenceStore } from "../../_stores/usePresenceStore";
import { useThreadsStore } from "../../_stores/useThreadsStore";
import { chatTitle } from "../../_utils/chat";
import { isMegafonia } from "../../_utils/megafonia";
import { SEARCH_KINDS, search, type MessageHit, type SearchKind } from "../../_utils/search";
import { toMsg, type RawMessage } from "../../_utils/thread";
import { Ic } from "../ui";
import { InboxSkeleton } from "../states";
import { ChatRow } from "./ChatRow";
import { People, useChatCreator } from "./People";
import { SearchResults } from "./SearchResults";
import { Settings } from "./Settings";

export type InboxTab = "chats" | "gente" | "ajustes";
export type LoadState = "loading" | "error" | "nosession" | "ready";

type ChatList = ReturnType<typeof useChatList>;

/**
 * The bandeja: brand, Nuevo chat and Ajustes, the Chats / Gente tabs, and whichever pane is chosen.
 * Chats = search, filter chips, offline banner, Fijados and Todos; every state has its own board.
 */
export function Inbox({
  tab,
  onTab,
  list,
  state,
  activeId,
  onOpenChat,
  offline,
  onReconnect,
  onFlash,
  older,
}: {
  tab: InboxTab;
  onTab: (t: InboxTab) => void;
  list: ChatList;
  state: LoadState;
  activeId: number | null;
  /** Opens a chat (switching to Chats); `hl` is the row key to highlight in the conversation. */
  onOpenChat: (chatId: number, hl?: string) => void;
  offline: boolean;
  onReconnect: () => void;
  onFlash: (text: string) => void;
  /** The open chat's older-page loader, for «Cargar anteriores» in the search. */
  older: { can: boolean; loading: boolean; load: () => void };
}) {
  const t = useTranslations("chatapp");
  const { myUuid, chats, megafonia, showMegafonia, sections, chips, filter, setFilter, unreadTotal, togglePin, toggleMute, markRead } = list;
  const me = myUuid ?? "";
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<SearchKind>("all");
  const typing = useTypingChatIds(myUuid);
  const byChat = useThreadsStore((s) => s.byChat);
  const presence = usePresenceStore((s) => s.byUuid);
  const { users } = useGetAllUsers();
  const hasQ = q.trim().length > 0;
  const playing = useMemo(() => Object.entries(presence).filter(([uuid, s]) => s === "ingame" && uuid !== myUuid).length, [presence, myUuid]);

  const results = useMemo(() => {
    if (!hasQ) return null;
    const rowsOf = (c: ChatVM): MsgVM[] =>
      byChat[c.id]?.rows ?? [...c.messages].reverse().map((m) => toMsg(c.id, m as unknown as RawMessage));
    return search({
      query: q,
      kind,
      myUuid: me,
      chats,
      people: ((users as { uuid: string; username: string }[] | null | undefined) ?? []).map((u) => ({ uuid: u.uuid, username: u.username })),
      rowsOf,
    });
  }, [hasQ, q, kind, me, chats, users, byChat]);

  const creator = useChatCreator(
    me,
    chats.filter((c) => c.type === CHAT_TYPE.DIRECT),
    list.refetch,
    (id) => {
      onTab("chats");
      setQ("");
      onOpenChat(id);
    },
    onFlash,
  );
  const ready = state === "ready";
  const down = state === "error" || state === "nosession";
  const noChats = !chats.some((c) => !isMegafonia(c));

  const chipLabels = hasQ
    ? SEARCH_KINDS.map((id) => ({ id, label: t(`search.kind.${id}`), n: undefined as number | undefined, on: kind === id, pick: () => setKind(kind === id ? "all" : id) }))
    : chips.map((c) => ({ id: c.id, label: t(`inbox.chip.${c.id}`), n: c.count, on: filter === c.id, pick: () => setFilter(filter === c.id ? "all" : c.id) }));

  const emptyTitle = noChats ? t("inbox.emptyNone") : filter === "unread" ? t("inbox.emptyRead") : t("inbox.emptyFilter");
  const emptyBody = noChats ? t("inbox.emptyNoneBody") : filter === "unread" ? t("inbox.emptyReadBody") : t("inbox.emptyFilterBody");

  return (
    <aside className="inbox" aria-label={t("inbox.label")}>
      <header className="ib-top">
        <div className="brand">
          <span className="mark" aria-hidden="true" />
          <span>{t("sidebar.title")}</span>
        </div>
        <button type="button" className="ibtn" aria-label={t("common.newChat")} title={t("common.newChat")} onClick={() => onTab("gente")}>
          <Ic name="edit" />
        </button>
        <button
          type="button"
          className="ibtn"
          aria-label={t("common.settings")}
          title={t("common.settings")}
          aria-pressed={tab === "ajustes"}
          onClick={() => onTab(tab === "ajustes" ? "chats" : "ajustes")}
        >
          <Ic name="settings" />
        </button>
      </header>
      <div className="tabs" role="tablist" aria-label={t("inbox.sections")}>
        <button type="button" role="tab" aria-selected={tab === "chats"} onClick={() => onTab("chats")}>
          {t("inbox.tabChats")}
          {ready && unreadTotal > 0 && (
            <span className="count" aria-label={t("inbox.unreadTotal", { count: unreadTotal })}>
              {unreadTotal}
            </span>
          )}
        </button>
        <button type="button" role="tab" aria-selected={tab === "gente"} onClick={() => onTab("gente")}>
          {t("inbox.tabPeople")}
          <span className="n">{t("inbox.playing", { count: playing })}</span>
        </button>
      </div>

      {state === "loading" && <InboxSkeleton />}
      {down && (
        <div className="empty ib-down">
          <span className="glyph">
            <Ic name="wifioff" />
          </span>
          <h3>{state === "error" ? t("error.title") : t("inbox.noSessionTitle")}</h3>
          <p>{state === "error" ? t("error.body") : t("inbox.noSessionBody")}</p>
          {state === "error" && (
            <button type="button" className="btn pri" onClick={() => void list.refetch()}>
              <Ic name="refresh" className="s" />
              {t("common.retry")}
            </button>
          )}
        </div>
      )}

      {ready && tab === "chats" && (
        <>
          <div className="ib-tools">
            <label className="field">
              <Ic name="search" className="s" />
              <span className="sr">{t("sidebar.searchPlaceholder")}</span>
              <input
                type="search"
                placeholder={t("sidebar.searchPlaceholder")}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setKind("all");
                }}
              />
              {hasQ && (
                <button type="button" className="ibtn sm" aria-label={t("inbox.clearSearch")} onClick={() => setQ("")}>
                  <Ic name="x" className="s" />
                </button>
              )}
            </label>
            <div className="chips" role="group" aria-label={t("inbox.filters")}>
              {chipLabels.map((c) => (
                <button key={c.id} type="button" className="chip" data-id={c.id} aria-pressed={c.on} onClick={c.pick}>
                  {c.label}
                  {c.n ? <span className="n">{c.n}</span> : null}
                </button>
              ))}
            </div>
          </div>
          {offline && (
            <div className="banner" role="status">
              <Ic name="wifioff" className="s" />
              <span>{t("inbox.offline")}</span>
              <button type="button" className="btn sm" onClick={onReconnect}>
                {t("common.retry")}
              </button>
            </div>
          )}
          <div className="list scroll">
            {!hasQ && (
              <>
                {showMegafonia && megafonia && (
                  <ChatRow
                    chat={megafonia}
                    myUuid={me}
                    active={megafonia.id === activeId}
                    typing={false}
                    onOpen={() => onOpenChat(megafonia.id)}
                    onTogglePin={() => togglePin(megafonia.id, !megafonia.pinned)}
                    onToggleMute={() => toggleMute(megafonia.id, !megafonia.muted)}
                    onMarkRead={() => void markRead(megafonia.id)}
                  />
                )}
                {sections.map((s) => (
                  <div key={s.id}>
                    {(s.id === "pinned" || sections.length > 1) && <div className="sec">{s.id === "pinned" ? t("sidebar.pinned") : t("sidebar.allChats")}</div>}
                    {s.chats.map((c) => (
                      <ChatRow
                        key={c.id}
                        chat={c}
                        myUuid={me}
                        active={c.id === activeId}
                        typing={typing.has(c.id)}
                        onOpen={() => onOpenChat(c.id)}
                        onTogglePin={() => togglePin(c.id, !c.pinned)}
                        onToggleMute={() => toggleMute(c.id, !c.muted)}
                        onMarkRead={() => void markRead(c.id)}
                      />
                    ))}
                  </div>
                ))}
                {sections.length === 0 && (!showMegafonia || noChats) && (
                  <div className="empty">
                    <span className="glyph">
                      <Ic name="message" />
                    </span>
                    <h3>{emptyTitle}</h3>
                    <p>{emptyBody}</p>
                    {noChats && (
                      <button type="button" className="btn pri" onClick={() => onTab("gente")}>
                        <Ic name="users" className="s" />
                        {t("inbox.findPeople")}
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
            {hasQ && results && (
              <SearchResults
                results={results}
                chats={chats}
                myUuid={me}
                chatTitleOf={(c) => chatTitle(c, me)}
                onOpenChat={(c) => {
                  onOpenChat(c.id);
                  setQ("");
                }}
                onOpenPerson={(uuid, name) => creator.openDirect({ uuid, username: name })}
                onOpenHit={(h: MessageHit) => onOpenChat(h.chatId, h.key)}
                canLoadOlder={older.can}
                loadingOlder={older.loading}
                onLoadOlder={older.load}
              />
            )}
          </div>
        </>
      )}

      {ready && tab === "gente" && (
        <People
          myUuid={me}
          chats={chats.filter((c) => c.type === CHAT_TYPE.DIRECT)}
          refetchChats={list.refetch}
          onFlash={onFlash}
          onOpenChat={(id) => {
            onTab("chats");
            onOpenChat(id);
          }}
        />
      )}
      {ready && tab === "ajustes" && <Settings onBack={() => onTab("chats")} onFlash={onFlash} />}
    </aside>
  );
}
