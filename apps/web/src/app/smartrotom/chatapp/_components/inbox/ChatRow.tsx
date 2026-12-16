"use client";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@boffmedia/ui/locale";
import { cn } from "@/lib/utils";
import { useLongPress } from "../../_hooks/useLongPress";
import type { ChatVM } from "../../_types/view";
import { CHAT_TYPE } from "../../_types/view";
import { chatTitle, lastMessage } from "../../_utils/chat";
import { isMegafonia } from "../../_utils/megafonia";
import { listStamp } from "../../_utils/format";
import { previewOf } from "../../_utils/preview";
import { ChatAv, Ic, Menu, MenuItem } from "../ui";

/**
 * One inbox row (Megafonía wears a megaphone tile and sits above the sections): avatar with presence, name, time, kind-icon preview or «escribiendo…», mute and
 * pin glyphs, unread badge; the ⋯ menu (Fijar, Silenciar, Marcar como leído) sits in the row's lower corner, and a touch long-press opens the same menu.
 */
export function ChatRow({
  chat,
  myUuid,
  active,
  typing,
  onOpen,
  onTogglePin,
  onToggleMute,
  onMarkRead,
}: {
  chat: ChatVM;
  myUuid: string;
  active: boolean;
  typing: boolean;
  onOpen: () => void;
  onTogglePin: () => void;
  onToggleMute: () => void;
  onMarkRead: () => void;
}) {
  const t = useTranslations("chatapp");
  const locale = useLocale();
  const [menu, setMenu] = useState(false);
  const lp = useLongPress(() => setMenu(true));
  const name = chatTitle(chat, myUuid);
  const last = lastMessage(chat);
  const pv = previewOf(chat, myUuid, t, intlLocale(locale));
  const mega = isMegafonia(chat);
  const showTyping = typing && chat.type === CHAT_TYPE.DIRECT;
  const run = (fn: () => void) => () => {
    setMenu(false);
    fn();
  };

  return (
    <div className={cn("rowwrap", mega && "mega")}>
      <button
        type="button"
        className={cn("row", chat.unread > 0 && "unread", mega && "mega")}
        aria-current={active ? "true" : undefined}
        {...lp.handlers}
        onClick={() => {
          if (!lp.consumeClick()) onOpen();
        }}
      >
        <ChatAv chat={chat} myUuid={myUuid} />
        <span className="mid">
          <span className="l1">
            <span className="nm">{name}</span>
            <span className="tm">{listStamp(last?.createdAt, t, locale)}</span>
          </span>
          <span className="l2">
            {showTyping ? (
              <span className="pv typing">{t("status.typing")}</span>
            ) : (
              <>
                {pv.icon && <Ic name={pv.icon} className="s" />}
                <span className="pv">{pv.text}</span>
              </>
            )}
            <span className="st">
              {chat.muted && (
                <>
                  <Ic name="belloff" className="s" />
                  <span className="sr">{t("row.muted")}</span>
                </>
              )}
              {chat.pinned && (
                <>
                  <Ic name="pin" className="s" />
                  <span className="sr">{t("row.pinned")}</span>
                </>
              )}
            </span>
            {chat.unread > 0 && (
              <span className="count" aria-label={t("row.unread", { count: chat.unread })}>
                {chat.unread}
              </span>
            )}
          </span>
        </span>
      </button>
      <button
        type="button"
        className="ibtn sm rowmore"
        aria-label={t("row.more", { name })}
        aria-expanded={menu}
        onClick={() => setMenu((v) => !v)}
      >
        <Ic name="more" className="s" />
      </button>
      {menu && (
        <Menu onClose={() => setMenu(false)}>
          <MenuItem icon="pin" onClick={run(onTogglePin)}>
            {chat.pinned ? t("row.unpin") : t("row.pin")}
          </MenuItem>
          <MenuItem icon={chat.muted ? "bell" : "belloff"} onClick={run(onToggleMute)}>
            {chat.muted ? t("row.unmute") : t("row.mute")}
          </MenuItem>
          {chat.unread > 0 && (
            <MenuItem icon="check" onClick={run(onMarkRead)}>
              {t("row.markRead")}
            </MenuItem>
          )}
        </Menu>
      )}
    </div>
  );
}
