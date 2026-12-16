"use client";
import { useCallback, useEffect, useRef } from "react";
import useSocketStore from "@/stores/useSocketStore";

export const TYPING_IDLE_MS = 2000;

/**
 * Emits chat:typing:start once per burst and chat:typing:stop after 2 s without input
 * (also on send and on unmount / chat change). Who is typing is read by useChatSocket, not here.
 */
export function useTyping(chatId: number | null, me: { uuid: string; username: string } | null) {
  const socket = useSocketStore((s) => s.socket);
  const active = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const live = useRef({ socket, chatId, me });
  live.current = { socket, chatId, me };

  const stop = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (!active.current) return;
    active.current = false;
    const { socket: s, chatId: id, me: u } = live.current;
    if (s && id != null && u) s.emit("chat:typing:stop", { chatId: id, uuid: u.uuid });
  }, []);

  /** Call on every input change with text in the box. */
  const notifyInput = useCallback(() => {
    const { socket: s, chatId: id, me: u } = live.current;
    if (!s || id == null || !u) return;
    if (!active.current) {
      active.current = true;
      s.emit("chat:typing:start", { chatId: id, uuid: u.uuid, username: u.username });
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(stop, TYPING_IDLE_MS);
  }, [stop]);

  // Leaving the chat (or unmounting) ends the burst.
  useEffect(() => stop, [chatId, stop]);

  return { notifyInput, stop };
}
