"use client";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { SetMeetAnswerDto, type RotomMessage } from "@boffmedia/shared";
import { ApiErrorCode } from "@boffmedia/shared/error-codes";
import { apiErrorCodeFrom, orThrow, userMessageFrom } from "@/services/boffAPI";
import useSocketStore from "@/stores/useSocketStore";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../_types/view";
import { EMPTY_THREAD, useThreadsStore, visibleRows } from "../_stores/useThreadsStore";
import type { Outgoing } from "../_utils/payloads";
import { PAGE_SIZE, dayGroups, keyOf, lastSeen, newClientKey, runs, tempId, toMsg, toggleReaction, type RawMessage } from "../_utils/thread";
import { JUMP_MAX_PAGES, loadUntil, quoteOf } from "../_utils/quote";
import { myAnswer, nextAnswer, withAnswer, type MeetAnswer } from "../_utils/meet";
import { markChatRead, patchChat, recordMessage } from "./useChatList";
import { useUndo } from "./useUndo";

// ---- sending: module level, so a queued or failed message outlives the open chat -----------------

interface OutboxEntry {
  chatId: number;
  uuid: string;
  out: Outgoing;
  replyToId?: number;
}
/** clientKey -> what to POST. Entries leave when the server accepts them, or when discarded. */
const outbox = new Map<string, OutboxEntry>();
let flushing = false;
/** Set by the mounted hook: tells the player when the server refused a send because of a block. */
let onRefused: ((e: unknown, type: string) => void) | null = null;

/** POSTs one outbox entry and settles its row. Resolves true when the server stored it. */
async function post(qc: QueryClient, clientKey: string): Promise<boolean> {
  const entry = outbox.get(clientKey);
  if (!entry) return false;
  const store = useThreadsStore.getState();
  store.sendingTemp(entry.chatId, clientKey);
  try {
    const saved = await ChatAppService.createMessage(entry.chatId, { message: entry.out.message, uuid: entry.uuid, type: entry.out.apiType, ...(entry.replyToId ? { replyToId: entry.replyToId } : {}) });
    // Images are stored as { imageUrl, meta }: the server row replaces the optimistic content.
    const server = toMsg(entry.chatId, {
      ...(saved as RawMessage),
      text: saved.text || entry.out.content,
      type: saved.type || entry.out.type,
      uuid: saved.uuid || entry.uuid,
    });
    outbox.delete(clientKey);
    store.resolveTemp(entry.chatId, clientKey, server);
    recordMessage(qc, server, false);
    return true;
  } catch (e) {
    store.failTemp(entry.chatId, clientKey);
    onRefused?.(e, entry.out.type);
    return false;
  }
}

/** Sends the queued rows (written while offline) in the order they were written. */
async function flushQueued(qc: QueryClient) {
  if (flushing) return;
  flushing = true;
  try {
    for (const [key, entry] of [...outbox]) {
      const row = useThreadsStore.getState().byChat[entry.chatId]?.rows.find((r) => r.clientKey === key);
      if (row?.send !== "queued") continue;
      await post(qc, key);
    }
  } finally {
    flushing = false;
  }
}

// ---- the hook -----------------------------------------------------------------------------------

/**
 * Everything an open chat needs: the merged thread, older pages, sending (Enviando / No enviado +
 * Reintentar / queued while offline), reactions and delete-for-everyone with an undo window.
 * Strings: toast.loadOlderFailed, toast.reactFailed, toast.deleteFailed, toast.editFailed, toast.originalNotFound.
 */
export function useThread(chat: ChatVM | null, myUuid: string | null, notify: (text: string) => void) {
  const t = useTranslations("chatapp");
  const qc = useQueryClient();
  const undo = useUndo();
  const connected = useSocketStore((s) => s.connectionState === "connected");
  const chatId = chat?.id ?? null;
  const thread = useThreadsStore((s) => (chatId != null ? (s.byChat[chatId] ?? EMPTY_THREAD) : EMPTY_THREAD));

  const latest = useRef({ chat, myUuid });
  latest.current = { chat, myUuid };

  // Opening a chat: seed from the list's last messages, fix the "Mensajes nuevos" row, then mark it read.
  useEffect(() => {
    const { chat: c, myUuid: me } = latest.current;
    if (!c || !me) return;
    const rows = [...c.messages].reverse().map((m) => toMsg(c.id, m as unknown as RawMessage));
    useThreadsStore.getState().seed(c.id, rows, { unread: c.unread, myUuid: me });
    void markChatRead(qc, c.id, me);
  }, [chatId, qc, myUuid != null]);

  // A refetch of the list brings fresher rows (reactions, readBy): merge by id, separator untouched.
  const serverMessages = chat?.messages;
  useEffect(() => {
    if (chatId == null || !serverMessages) return;
    const store = useThreadsStore.getState();
    if (!store.byChat[chatId]?.seeded) return;
    store.mergeServer(chatId, [...serverMessages].reverse().map((m) => toMsg(chatId, m as unknown as RawMessage)));
  }, [chatId, serverMessages]);

  // CHAT_BLOCKED never says who blocked whom: one plain notice (the row stays «No enviado»).
  useEffect(() => {
    onRefused = (e, type) => {
      if (apiErrorCodeFrom(e) === ApiErrorCode.CHAT_BLOCKED) notify(t("toast.blockedSend"));
      // A ficha the server could not read (gone from the team or PC, or the game offline): its own Spanish reason.
      else if (type === "poke") notify(userMessageFrom(e, t("toast.sendFailed")));
    };
    return () => {
      onRefused = null;
    };
  }, [t, notify]);

  // Back online: the messages written meanwhile go out in order.
  useEffect(() => {
    if (connected) void flushQueued(qc);
  }, [connected, qc]);

  /** Resolves true when a page was loaded. */
  const loadOlder = useCallback(async (): Promise<boolean> => {
    if (chatId == null) return false;
    const store = useThreadsStore.getState();
    const s = store.byChat[chatId];
    if (!s || s.loadingOlder || s.atStart || s.oldestId == null) return false;
    store.setLoadingOlder(chatId, true);
    try {
      const page = await orThrow(ChatAppService.getMessages(chatId, { limit: PAGE_SIZE, before: s.oldestId }));
      store.olderLoaded(chatId, page.map((m) => toMsg(chatId, m as unknown as RawMessage)), PAGE_SIZE);
      return true;
    } catch {
      store.setLoadingOlder(chatId, false);
      notify(t("toast.loadOlderFailed"));
      return false;
    }
  }, [chatId, t, notify]);

  /**
   * Optimistic row now; POST right away, or queued (clock) while the socket is down. `reply` is the
   * message being answered: the temp row shows its quote until the server row replaces it.
   */
  const send = useCallback(
    (out: Outgoing, reply?: MsgVM | null) => {
      const { chat: c, myUuid: me } = latest.current;
      if (!c || !me) return;
      const clientKey = newClientKey();
      const online = useSocketStore.getState().connectionState === "connected";
      const replyToId = reply?.id ?? undefined;
      outbox.set(clientKey, { chatId: c.id, uuid: me, out, replyToId });
      useThreadsStore.getState().addTemp(c.id, {
        id: null,
        clientKey,
        chatId: c.id,
        uuid: me,
        type: out.type,
        content: out.content,
        createdAt: new Date().toISOString(),
        reactions: [],
        readBy: [],
        status: "sent",
        send: online ? "sending" : "queued",
        replyTo: reply && replyToId ? quoteOf(reply) : null,
      });
      if (online) void post(qc, clientKey);
    },
    [qc],
  );

  /**
   * A row the server stored outside the outbox (a money card from its own route): put it in the
   * thread of `chatId` (the chat it was sent from, even if another is open now) and the list. The socket echo of the same id merges into it.
   */
  const receive = useCallback(
    (chatId: number, saved: RotomMessage) => {
      const row = toMsg(chatId, saved as unknown as RawMessage);
      useThreadsStore.getState().mergeServer(chatId, [row]);
      recordMessage(qc, row, false);
    },
    [qc],
  );

  /** "Reintentar" on a failed row. */
  const retry = useCallback(
    (row: MsgVM) => {
      if (row.clientKey && row.send === "failed") void post(qc, row.clientKey);
    },
    [qc],
  );

  /** Own message that never left: drop it. */
  const discard = useCallback((row: MsgVM) => {
    if (!row.clientKey || row.id != null) return;
    outbox.delete(row.clientKey);
    useThreadsStore.getState().dropTemp(row.chatId, row.clientKey);
  }, []);

  const react = useCallback(
    (row: MsgVM, emoji: string) => {
      const me = latest.current.myUuid;
      if (row.id == null || !me) return;
      const store = useThreadsStore.getState();
      const before = row.reactions;
      store.patch(row.chatId, row.id, (m) => ({ ...m, reactions: toggleReaction(m.reactions, emoji, me) }));
      ChatAppService.reactToMessage(row.id, { uuid: me, emoji }).catch(() => {
        store.patch(row.chatId, row.id!, (m) => ({ ...m, reactions: before }));
        notify(t("toast.reactFailed"));
      });
    },
    [t, notify],
  );

  /**
   * «Voy» / «No puedo» on a Quedada: shown at once, restored with a toast when the server refuses.
   * Pressing the answer already given clears it.
   */
  const answer = useCallback(
    (row: MsgVM, pressed: MeetAnswer) => {
      const me = latest.current.myUuid;
      if (row.id == null || !me) return;
      const id = row.id;
      const chatId = row.chatId;
      const before = row.answers;
      const next = nextAnswer(myAnswer(before, me), pressed);
      const store = useThreadsStore.getState();
      store.patch(chatId, id, (m) => ({ ...m, answers: withAnswer(m.answers, me, next) }));
      ChatAppService.answerMeet(id, { answer: next === null ? null : next === "yes" ? SetMeetAnswerDto.answer.YES : SetMeetAnswerDto.answer.NO })
        .then((saved) => {
          if (saved.answers) useThreadsStore.getState().patch(chatId, id, (m) => ({ ...m, answers: saved.answers }));
        })
        .catch(() => {
          useThreadsStore.getState().patch(chatId, id, (m) => ({ ...m, answers: before }));
          notify(t("toast.answerFailed"));
        });
    },
    [t, notify],
  );

  /**
   * "Eliminar para todos": hidden now, DELETE after the undo window. Returns the key to pass to
   * undoDelete from the Flash's Deshacer, or null when there was nothing to delete remotely.
   */
  const deleteForAll = useCallback(
    (row: MsgVM): string | null => {
      const me = latest.current.myUuid;
      if (!me) return null;
      if (row.id == null) {
        discard(row);
        return null;
      }
      const id = row.id;
      const key = row.clientKey ?? String(id);
      const store = useThreadsStore.getState();
      store.hideLocal(row.chatId, key);
      undo.schedule(`del:${key}`, {
        commit: async () => {
          try {
            await ChatAppService.deleteMessage(id, { messageId: id, uuid: me });
            useThreadsStore.getState().removeById(row.chatId, id);
          } catch (e) {
            notify(t("toast.deleteFailed"));
            throw e;
          }
        },
        revert: () => useThreadsStore.getState().restore(row.chatId, key),
      });
      return key;
    },
    [undo, discard, t, notify],
  );

  /** «Editar» on my own text message: shown at once, restored with a toast when the server refuses. */
  const edit = useCallback(
    (row: MsgVM, content: string) => {
      const me = latest.current.myUuid;
      if (row.id == null || !me || content === row.content) return;
      const id = row.id;
      const chatId = row.chatId;
      const before = { content: row.content, editedAt: row.editedAt ?? null };
      const store = useThreadsStore.getState();
      store.patch(chatId, id, (m) => ({ ...m, content, editedAt: new Date().toISOString() }));
      ChatAppService.updateMessage(id, { messageId: id, content, uuid: me })
        .then((saved) => {
          const editedAt = saved.editedAt ?? new Date().toISOString();
          useThreadsStore.getState().patch(chatId, id, (m) => ({ ...m, editedAt }));
          patchChat(qc, chatId, (c) => ({ ...c, messages: c.messages.map((m) => (m.id === id ? { ...m, content, editedAt } : m)) }));
        })
        .catch(() => {
          useThreadsStore.getState().patch(chatId, id, (m) => ({ ...m, ...before }));
          notify(t("toast.editFailed"));
        });
    },
    [qc, t, notify],
  );

  /**
   * Scrolls to a quoted message: loads older pages until it is there (10 at most). Resolves the row key
   * to highlight, or null after a toast.
   */
  const jumpTo = useCallback(
    async (messageId: number): Promise<string | null> => {
      if (chatId == null) return null;
      const find = () => useThreadsStore.getState().byChat[chatId]?.rows.find((r) => r.id === messageId);
      const res = await loadUntil(
        () => !!find(),
        loadOlder,
        () => !!useThreadsStore.getState().byChat[chatId]?.atStart,
        JUMP_MAX_PAGES,
      );
      if (res === "found") {
        const row = find();
        return row ? keyOf(row) : null;
      }
      if (res !== "failed") notify(t("toast.originalNotFound"));
      return null;
    },
    [chatId, loadOlder, t, notify],
  );

  const undoDelete = useCallback((key: string) => undo.cancel(`del:${key}`), [undo]);

  const rows = useMemo(() => visibleRows(thread), [thread]);
  const positions = useMemo(() => runs(rows, thread.firstUnreadKey), [rows, thread.firstUnreadKey]);
  const days = useMemo(() => dayGroups(rows), [rows]);
  const seen = useMemo(() => (myUuid ? lastSeen(rows, myUuid, chat?.type === CHAT_TYPE.SAVED) : null), [rows, myUuid, chat?.type]);

  return {
    /** Oldest to newest, without rows hidden by a pending delete. */
    rows,
    /** Run position of each row (p-first / p-mid / p-last / p-solo), same index as `rows`. */
    positions,
    /** Rows grouped by calendar day, for the day pills. */
    days,
    /** Row key the "Mensajes nuevos" separator goes before, or null. */
    firstUnreadKey: thread.firstUnreadKey,
    /** My newest read message: "Visto" (DM) / "Visto por N" (group) + heads. */
    seen,
    atStart: thread.atStart,
    loadingOlder: thread.loadingOlder,
    seeded: thread.seeded,
    /** Socket connected; false means new messages queue (clock). */
    connected,
    loadOlder,
    send,
    receive,
    retry,
    discard,
    react,
    edit,
    answer,
    jumpTo,
    deleteForAll,
    undoDelete,
  };
}
