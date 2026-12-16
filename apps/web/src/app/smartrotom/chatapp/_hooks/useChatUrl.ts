"use client";
import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

/**
 * `?chat=<id>` as the open chat. Selecting and closing use router.replace so the back button
 * is not spammed with history entries. `chatIds` is the list of the player's chats, or null
 * while it loads: an id that is not in a loaded list is `notFound`.
 */
export function useChatUrl(chatIds: ReadonlyArray<number> | null) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const raw = params.get("chat");

  const chatId = useMemo(() => {
    if (raw == null || raw === "") return null;
    const n = Number(raw);
    return Number.isInteger(n) && n > 0 ? n : Number.NaN;
  }, [raw]);

  const notFound = chatId !== null && chatIds !== null && (Number.isNaN(chatId) || !chatIds.includes(chatId));

  const write = useCallback(
    (id: number | null) => {
      const next = new URLSearchParams(params.toString());
      if (id == null) next.delete("chat");
      else next.set("chat", String(id));
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  return {
    /** The open chat id (null = none; NaN is never returned, a bad id is notFound). */
    chatId: chatId === null || Number.isNaN(chatId) ? null : chatId,
    notFound,
    select: useCallback((id: number) => write(id), [write]),
    close: useCallback(() => write(null), [write]),
  };
}
