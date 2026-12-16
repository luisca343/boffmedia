"use client";
import { useEffect, useMemo } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import useSocketStore from "@/stores/useSocketStore";
import { isMinecraft } from "@/services/mcef/mcefHelper";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import type { MeetAnswers } from "@boffmedia/shared";
import type { Reaction } from "../_types/view";
import type { PresenceStatus } from "../_stores/usePresenceStore";
import { usePresenceStore } from "../_stores/usePresenceStore";
import { useChatSettings } from "../_stores/useChatSettings";
import { useThreadsStore } from "../_stores/useThreadsStore";
import { addReader, toMsg, type RawMessage } from "../_utils/thread";
import { playTone } from "../_utils/tone";
import { CHATS_KEY, patchChat, recordMessage } from "./useChatList";
import type { ChatVM } from "../_types/view";

// ---- who is typing ------------------------------------------------------------------------------

/** A typing:start whose stop never arrives (tab closed, connection lost) expires on its own. */
export const TYPING_EXPIRE_MS = 6000;

interface TypingState {
  /** chatId -> uuid -> username */
  byChat: Record<number, Record<string, string | undefined>>;
  start: (chatId: number, uuid: string, username?: string) => void;
  stop: (chatId: number, uuid: string) => void;
}

const timers = new Map<string, ReturnType<typeof setTimeout>>();

export const useTypingStore = create<TypingState>()((set, get) => ({
  byChat: {},
  start: (chatId, uuid, username) => {
    const k = `${chatId}:${uuid}`;
    clearTimeout(timers.get(k));
    timers.set(k, setTimeout(() => get().stop(chatId, uuid), TYPING_EXPIRE_MS));
    set((s) => ({ byChat: { ...s.byChat, [chatId]: { ...s.byChat[chatId], [uuid]: username } } }));
  },
  stop: (chatId, uuid) => {
    const k = `${chatId}:${uuid}`;
    clearTimeout(timers.get(k));
    timers.delete(k);
    set((s) => {
      const cur = s.byChat[chatId];
      if (!cur || !(uuid in cur)) return s;
      const { [uuid]: _gone, ...rest } = cur;
      const byChat = { ...s.byChat };
      if (Object.keys(rest).length) byChat[chatId] = rest;
      else delete byChat[chatId];
      return { byChat };
    });
  },
}));

export interface Typer {
  uuid: string;
  username?: string;
}

/** Everyone typing in a chat except me. */
export function useTypers(chatId: number | null, myUuid: string | null | undefined): Typer[] {
  const rec = useTypingStore((s) => (chatId != null ? s.byChat[chatId] : undefined));
  return useMemo(
    () => (rec ? Object.entries(rec).filter(([uuid]) => uuid !== myUuid).map(([uuid, username]) => ({ uuid, username })) : []),
    [rec, myUuid],
  );
}

/** Chats where someone other than me is typing (inbox rows). */
export function useTypingChatIds(myUuid: string | null | undefined): Set<number> {
  const byChat = useTypingStore((s) => s.byChat);
  return useMemo(() => {
    const ids = new Set<number>();
    for (const [id, rec] of Object.entries(byChat)) if (Object.keys(rec).some((u) => u !== myUuid)) ids.add(Number(id));
    return ids;
  }, [byChat, myUuid]);
}

// ---- cache patches ------------------------------------------------------------------------------

const patchCachedMessages = (qc: QueryClient, chatId: number, fn: (m: ChatVM["messages"][number]) => ChatVM["messages"][number]) =>
  patchChat(qc, chatId, (c) => ({ ...c, messages: c.messages.map(fn) }));

interface MessagePayload {
  chatId: number;
  id: number;
  type?: string;
  content?: string;
  createdAt?: string;
  uuid?: string;
  editedAt?: string | null;
  replyTo?: RawMessage["replyTo"];
  answers?: MeetAnswers;
}

// ---- the hook -----------------------------------------------------------------------------------

/**
 * The one socket subscription for ChatApp. Mount it once (ChatApp root).
 * @param myUuid     the signed-in player
 * @param activeChatId the chat open on screen, or null (messages landing there count as read)
 * It only ever removes its own handlers: the socket is global and RotomNav owns its lifecycle.
 */
export function useChatSocket(myUuid: string | null | undefined, activeChatId: number | null) {
  const socket = useSocketStore((s) => s.socket);
  const qc = useQueryClient();

  useEffect(() => {
    if (!socket || !myUuid) return;

    // The gateway sends presence:list only at smartrotom:connection; ask again if already connected (E2).
    const user = useSocketStore.getState().user;
    if (socket.connected && user) socket.emit("smartrotom:connection", { ...user, inGame: isMinecraft() });

    const onMessage = (d: MessagePayload) => {
      if (d.chatId < 0) return; // global announcements are not chat rows
      const msg = toMsg(d.chatId, d);
      const mine = d.uuid === myUuid;
      const active = d.chatId === activeChatId && !document.hidden;
      if (d.uuid) useTypingStore.getState().stop(d.chatId, d.uuid);

      if (!recordMessage(qc, msg, !mine && d.chatId !== activeChatId)) void qc.invalidateQueries({ queryKey: CHATS_KEY });
      // A group change (rename, members, roles) arrives as a system line: names, members and roles come with the list.
      else if (d.type === "system") void qc.invalidateQueries({ queryKey: CHATS_KEY });
      if (useThreadsStore.getState().byChat[d.chatId]?.seeded) useThreadsStore.getState().mergeServer(d.chatId, [msg]);

      if (mine) return;
      if (d.chatId === activeChatId) {
        // Landing in the chat already open counts as read straight away.
        ChatAppService.markMessageAsRead(d.id, { messageId: d.id, uuid: myUuid }).catch(() => undefined);
      }
      const muted = qc.getQueryData<ChatVM[]>(CHATS_KEY)?.find((c) => c.id === d.chatId)?.muted;
      if (useChatSettings.getState().sounds && !muted && !active) playTone();
    };

    const onStart = (d: { chatId: number; uuid: string; username?: string }) => useTypingStore.getState().start(d.chatId, d.uuid, d.username);
    const onStop = (d: { chatId: number; uuid: string }) => useTypingStore.getState().stop(d.chatId, d.uuid);

    const onReaction = (d: { chatId: number; messageId: number; reactions: Reaction[] }) => {
      useThreadsStore.getState().patch(d.chatId, d.messageId, (m) => ({ ...m, reactions: d.reactions }));
      patchCachedMessages(qc, d.chatId, (m) => (m.id === d.messageId ? { ...m, reactions: d.reactions } : m));
    };

    const onRead = (d: { chatId: number; messageId: number; uuid: string }) => {
      if (d.uuid === myUuid) return;
      useThreadsStore.getState().addReader(d.chatId, d.messageId, d.uuid);
      patchCachedMessages(qc, d.chatId, (m) =>
        m.id === d.messageId && m.uuid === myUuid && !m.readBy?.includes(d.uuid)
          ? { ...m, readBy: [...(m.readBy ?? []), d.uuid], status: "read" }
          : m,
      );
    };

    const onReadBulk = (d: { chatId: number; messageIds: number[]; uuid: string }) => {
      if (d.uuid === myUuid) return;
      const ids = new Set(d.messageIds);
      useThreadsStore.setState((s) => {
        const t = s.byChat[d.chatId];
        if (!t) return s;
        let rows = t.rows;
        for (const id of ids) rows = addReader(rows, id, d.uuid);
        return { byChat: { ...s.byChat, [d.chatId]: { ...t, rows } } };
      });
      patchCachedMessages(qc, d.chatId, (m) =>
        ids.has(m.id) && m.uuid === myUuid && !m.readBy?.includes(d.uuid) ? { ...m, readBy: [...(m.readBy ?? []), d.uuid], status: "read" } : m,
      );
    };

    const onDeleted = (d: { chatId: number; messageId: number }) => {
      useThreadsStore.getState().removeById(d.chatId, d.messageId);
      patchChat(qc, d.chatId, (c) => ({ ...c, messages: c.messages.filter((m) => m.id !== d.messageId) }));
    };

    const onEdited = (d: { chatId: number; id: number; content: string; editedAt: string }) => {
      useThreadsStore.getState().patch(d.chatId, d.id, (m) => ({ ...m, content: d.content, editedAt: d.editedAt }));
      patchCachedMessages(qc, d.chatId, (m) => (m.id === d.id ? { ...m, content: d.content, editedAt: d.editedAt } : m));
    };

    const onAnswered = (d: { chatId: number; messageId: number; answers: MeetAnswers }) => {
      useThreadsStore.getState().patch(d.chatId, d.messageId, (m) => ({ ...m, answers: d.answers }));
      patchCachedMessages(qc, d.chatId, (m) => (m.id === d.messageId ? { ...m, answers: d.answers } : m));
    };

    const onPresenceList = (list: { uuid: string; status: PresenceStatus }[]) => usePresenceStore.getState().setList(list);
    const onPresence = (d: { uuid: string; status: PresenceStatus }) => usePresenceStore.getState().update(d.uuid, d.status);

    socket.on("chat:message", onMessage);
    socket.on("chat:typing:start", onStart);
    socket.on("chat:typing:stop", onStop);
    socket.on("chat:reaction", onReaction);
    socket.on("chat:read", onRead);
    socket.on("chat:read:bulk", onReadBulk);
    socket.on("chat:message:deleted", onDeleted);
    socket.on("chat:message:edited", onEdited);
    socket.on("chat:message:answered", onAnswered);
    socket.on("presence:list", onPresenceList);
    socket.on("presence:update", onPresence);
    return () => {
      socket.off("chat:message", onMessage);
      socket.off("chat:typing:start", onStart);
      socket.off("chat:typing:stop", onStop);
      socket.off("chat:reaction", onReaction);
      socket.off("chat:read", onRead);
      socket.off("chat:read:bulk", onReadBulk);
      socket.off("chat:message:deleted", onDeleted);
      socket.off("chat:message:edited", onEdited);
      socket.off("chat:message:answered", onAnswered);
      socket.off("presence:list", onPresenceList);
      socket.off("presence:update", onPresence);
    };
  }, [socket, myUuid, activeChatId, qc]);
}
