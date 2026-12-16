"use client";
import { useCallback, useMemo, useState } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { orThrow } from "@/services/boffAPI";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../_types/view";
import { useThreadsStore } from "../_stores/useThreadsStore";
import { isMegafonia } from "../_utils/megafonia";

/** The chat list lives in react-query under this key; sockets and sends patch it with setQueryData. */
export const CHATS_KEY = ["chatapp", "chats"] as const;

export type ChatFilter = "all" | "unread" | "direct" | "groups";
export type ChatSectionId = "pinned" | "all";

export interface ChatSection {
  id: ChatSectionId;
  chats: ChatVM[];
}

export interface ChatChip {
  id: ChatFilter;
  /** Only the unread chip carries a count (chats with something unread). */
  count?: number;
}

// ---- cache helpers shared with useChatSocket / useThread ----------------------------------------

export function patchChat(qc: QueryClient, chatId: number, fn: (c: ChatVM) => ChatVM) {
  qc.setQueryData<ChatVM[]>(CHATS_KEY, (prev) => (prev ? prev.map((c) => (c.id === chatId ? fn(c) : c)) : prev));
}

/**
 * Puts a message at the head of a chat in the cached list (previews, ordering, unread badge).
 * Returns false when the chat is not in the list yet (a brand-new DM): the caller refetches.
 */
export function recordMessage(qc: QueryClient, m: MsgVM, countUnread: boolean): boolean {
  const list = qc.getQueryData<ChatVM[]>(CHATS_KEY);
  if (!list?.some((c) => c.id === m.chatId)) return false;
  patchChat(qc, m.chatId, (c) => {
    if (m.id != null && c.messages.some((x) => x.id === m.id)) return c;
    const row = { id: m.id ?? 0, content: m.content, createdAt: m.createdAt, uuid: m.uuid, type: m.type, reactions: m.reactions, readBy: m.readBy, status: m.status, editedAt: m.editedAt ?? null, replyTo: m.replyTo ?? null };
    return { ...c, messages: [row as ChatVM["messages"][number], ...c.messages], unread: countUnread ? c.unread + 1 : c.unread };
  });
  return true;
}

/**
 * Clears the badge now and persists it; on failure the count comes back. Resolves true when the
 * server accepted it (or there was nothing unread).
 */
export async function markChatRead(qc: QueryClient, chatId: number, myUuid: string): Promise<boolean> {
  const previous = qc.getQueryData<ChatVM[]>(CHATS_KEY)?.find((c) => c.id === chatId)?.unread ?? 0;
  if (previous === 0 || !myUuid) return true;
  patchChat(qc, chatId, (c) => ({ ...c, unread: 0 }));
  try {
    await ChatAppService.markChatAsRead(chatId, { uuid: myUuid });
    return true;
  } catch {
    patchChat(qc, chatId, (c) => ({ ...c, unread: Math.max(c.unread, previous) }));
    return false;
  }
}

// ---- the hook -----------------------------------------------------------------------------------

const timeOf = (iso: string | Date | undefined) => (iso ? new Date(iso).getTime() || 0 : 0);

/** Latest activity of a chat: its newest cached message, its open thread, or its creation. */
function activityOf(c: ChatVM, threadRows: MsgVM[] | undefined): number {
  const cached = timeOf(c.messages[0]?.createdAt);
  const open = threadRows?.length ? Math.max(...threadRows.map((r) => timeOf(r.createdAt))) : 0;
  return Math.max(cached, open, timeOf(c.createdAt));
}

export function useChatList() {
  const t = useTranslations("chatapp");
  const qc = useQueryClient();
  const uuid = useRotomUuid();
  const [filter, setFilter] = useState<ChatFilter>("all");
  const byChat = useThreadsStore((s) => s.byChat);

  const query = useQuery({
    queryKey: CHATS_KEY,
    enabled: !!uuid,
    queryFn: async () => (await orThrow(ChatAppService.getChats(uuid!))) as unknown as ChatVM[],
  });

  // Of the public chats (type 0) only Megafonía has a place in the app; it is in `chats` but never in the sections.
  const sorted = useMemo(() => {
    const list = (query.data ?? []).filter((c) => c.type !== CHAT_TYPE.PUBLIC || isMegafonia(c));
    return [...list].sort((a, b) => activityOf(b, byChat[b.id]?.rows) - activityOf(a, byChat[a.id]?.rows));
  }, [query.data, byChat]);

  const unreadChats = useMemo(() => sorted.filter((c) => c.unread > 0).length, [sorted]);
  const unreadTotal = useMemo(() => sorted.reduce((n, c) => n + (c.muted ? 0 : c.unread), 0), [sorted]);

  const chips: ChatChip[] = useMemo(
    () => [{ id: "all" }, { id: "unread", count: unreadChats }, { id: "direct" }, { id: "groups" }],
    [unreadChats],
  );

  const megafonia = useMemo(() => sorted.find(isMegafonia) ?? null, [sorted]);
  /** The Megafonía row sits above the sections: Todos always, No leídos only while it has unread, never under Directos or Grupos. */
  const showMegafonia = !!megafonia && (filter === "all" || (filter === "unread" && megafonia.unread > 0));

  const visible = useMemo(
    () =>
      sorted.filter((c) => {
        if (isMegafonia(c)) return false;
        if (filter === "unread") return c.unread > 0;
        if (filter === "direct") return c.type === CHAT_TYPE.DIRECT;
        if (filter === "groups") return c.type === CHAT_TYPE.GROUP;
        return true;
      }),
    [sorted, filter],
  );

  const sections: ChatSection[] = useMemo(() => {
    const pinned = visible.filter((c) => c.pinned);
    const rest = visible.filter((c) => !c.pinned);
    return [pinned.length ? { id: "pinned" as const, chats: pinned } : null, rest.length ? { id: "all" as const, chats: rest } : null].filter(
      (s): s is ChatSection => s !== null,
    );
  }, [visible]);

  const flag = useCallback(
    (chatId: number, field: "pinned" | "muted", value: boolean) => {
      const prev = qc.getQueryData<ChatVM[]>(CHATS_KEY)?.find((c) => c.id === chatId)?.[field] ?? false;
      patchChat(qc, chatId, (c) => ({ ...c, [field]: value }));
      const call = field === "pinned" ? ChatAppService.setChatPinned(chatId, { uuid: uuid!, pinned: value }) : ChatAppService.setChatMuted(chatId, { uuid: uuid!, muted: value });
      call.catch(() => {
        patchChat(qc, chatId, (c) => ({ ...c, [field]: prev }));
        toast.error(t(field === "pinned" ? "toast.pinFailed" : "toast.muteFailed"));
      });
    },
    [qc, uuid, t],
  );

  const togglePin = useCallback((chatId: number, pinned: boolean) => flag(chatId, "pinned", pinned), [flag]);
  const toggleMute = useCallback((chatId: number, muted: boolean) => flag(chatId, "muted", muted), [flag]);

  const markRead = useCallback(
    async (chatId: number) => {
      if (!uuid) return;
      if (!(await markChatRead(qc, chatId, uuid))) toast.error(t("toast.markReadFailed"));
    },
    [qc, uuid, t],
  );

  return {
    myUuid: uuid,
    /** Every chat, newest activity first, Megafonía included (no other public chat). */
    chats: sorted,
    /** Megafonía, when the server has created it. */
    megafonia,
    /** Whether its row shows under the current filter. */
    showMegafonia,
    /** After the filter chip; Megafonía is not part of it. */
    visible,
    /** Fijados + Todos (a section is omitted when empty). */
    sections,
    chips,
    filter,
    setFilter,
    unreadChats,
    /** Unread messages excluding muted chats (the nav badge). */
    unreadTotal,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
    togglePin,
    toggleMute,
    markRead,
  };
}
