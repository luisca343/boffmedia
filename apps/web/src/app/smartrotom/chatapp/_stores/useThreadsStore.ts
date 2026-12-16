import { create } from "zustand";
import type { MsgVM, SendState } from "../_types/view";
import { PAGE_SIZE, firstUnread, keyOf, mergeById, reconcile, sortRows, addReader } from "../_utils/thread";

export interface ThreadState {
  /** Oldest to newest (see sortRows). Includes own rows that have no server id yet. */
  rows: MsgVM[];
  /** Smallest server id loaded: the `before` cursor for the next older page. */
  oldestId: number | null;
  /** The first message of the chat is loaded. */
  atStart: boolean;
  loadingOlder: boolean;
  seeded: boolean;
  /** Row key the "Mensajes nuevos" separator goes before; fixed at open. */
  firstUnreadKey: string | null;
  /** Keys hidden locally while a delete waits out its undo window. */
  hidden: string[];
}

export const EMPTY_THREAD: ThreadState = {
  rows: [],
  oldestId: null,
  atStart: false,
  loadingOlder: false,
  seeded: false,
  firstUnreadKey: null,
  hidden: [],
};

interface ThreadsStore {
  byChat: Record<number, ThreadState>;
  /** Open a chat: merge the chat list's last messages (oldest first) and fix the unread separator. */
  seed: (chatId: number, rows: MsgVM[], opts: { unread: number; myUuid: string }) => void;
  /** A refetch or a socket message: merge by id, never touches the separator. */
  mergeServer: (chatId: number, rows: MsgVM[]) => void;
  setLoadingOlder: (chatId: number, on: boolean) => void;
  /** An older page arrived (`requested` = the limit asked for; a short page means the start). */
  olderLoaded: (chatId: number, rows: MsgVM[], requested: number) => void;
  addTemp: (chatId: number, row: MsgVM) => void;
  resolveTemp: (chatId: number, clientKey: string, server: MsgVM) => void;
  failTemp: (chatId: number, clientKey: string) => void;
  queueTemp: (chatId: number, clientKey: string) => void;
  /** Back to "Enviando" (retry, or the queue flushing). */
  sendingTemp: (chatId: number, clientKey: string) => void;
  /** Own row that never reached the server, discarded. */
  dropTemp: (chatId: number, clientKey: string) => void;
  removeById: (chatId: number, id: number) => void;
  hideLocal: (chatId: number, key: string) => void;
  restore: (chatId: number, key: string) => void;
  patch: (chatId: number, id: number, fn: (m: MsgVM) => MsgVM) => void;
  /** chat:read: one more reader on a message. */
  addReader: (chatId: number, messageId: number, uuid: string) => void;
  clearUnreadMarker: (chatId: number) => void;
}

const minId = (rows: MsgVM[]) => rows.reduce<number | null>((m, r) => (r.id != null && r.id > 0 && (m == null || r.id < m) ? r.id : m), null);

export const useThreadsStore = create<ThreadsStore>()((set) => {
  const update = (chatId: number, fn: (t: ThreadState) => Partial<ThreadState>) =>
    set((s) => {
      const t = s.byChat[chatId] ?? EMPTY_THREAD;
      return { byChat: { ...s.byChat, [chatId]: { ...t, ...fn(t) } } };
    });
  const setSend = (chatId: number, clientKey: string, send: SendState) =>
    update(chatId, (t) => ({ rows: t.rows.map((r) => (r.clientKey === clientKey && r.id == null ? { ...r, send } : r)) }));

  return {
    byChat: {},
    seed: (chatId, rows, { unread, myUuid }) =>
      update(chatId, (t) => {
        const merged = mergeById(t.rows, rows);
        return {
          rows: merged,
          oldestId: minId(merged),
          atStart: t.seeded ? t.atStart : rows.length < PAGE_SIZE,
          seeded: true,
          firstUnreadKey: firstUnread(merged, unread, myUuid),
          hidden: t.hidden,
        };
      }),
    mergeServer: (chatId, rows) =>
      update(chatId, (t) => {
        const merged = mergeById(t.rows, rows);
        return { rows: merged, oldestId: minId(merged) };
      }),
    setLoadingOlder: (chatId, loadingOlder) => update(chatId, () => ({ loadingOlder })),
    olderLoaded: (chatId, rows, requested) =>
      update(chatId, (t) => {
        const merged = mergeById(t.rows, rows);
        return { rows: merged, oldestId: minId(merged), atStart: rows.length < requested, loadingOlder: false };
      }),
    addTemp: (chatId, row) => update(chatId, (t) => ({ rows: sortRows([...t.rows, row]) })),
    resolveTemp: (chatId, clientKey, server) => update(chatId, (t) => ({ rows: reconcile(t.rows, clientKey, server) })),
    failTemp: (chatId, clientKey) => setSend(chatId, clientKey, "failed"),
    queueTemp: (chatId, clientKey) => setSend(chatId, clientKey, "queued"),
    sendingTemp: (chatId, clientKey) => setSend(chatId, clientKey, "sending"),
    dropTemp: (chatId, clientKey) =>
      update(chatId, (t) => ({ rows: t.rows.filter((r) => !(r.clientKey === clientKey && r.id == null)) })),
    removeById: (chatId, id) =>
      update(chatId, (t) => {
        const gone = t.rows.find((r) => r.id === id);
        return {
          rows: t.rows.filter((r) => r.id !== id),
          hidden: gone ? t.hidden.filter((k) => k !== keyOf(gone)) : t.hidden,
        };
      }),
    hideLocal: (chatId, key) => update(chatId, (t) => ({ hidden: t.hidden.includes(key) ? t.hidden : [...t.hidden, key] })),
    restore: (chatId, key) => update(chatId, (t) => ({ hidden: t.hidden.filter((k) => k !== key) })),
    patch: (chatId, id, fn) => update(chatId, (t) => ({ rows: t.rows.map((r) => (r.id === id ? fn(r) : r)) })),
    addReader: (chatId, messageId, uuid) => update(chatId, (t) => ({ rows: addReader(t.rows, messageId, uuid) })),
    clearUnreadMarker: (chatId) => update(chatId, () => ({ firstUnreadKey: null })),
  };
});

/** Rows to render: hidden ones (delete pending undo) filtered out. */
export function visibleRows(t: ThreadState): MsgVM[] {
  return t.hidden.length === 0 ? t.rows : t.rows.filter((r) => !t.hidden.includes(keyOf(r)));
}
