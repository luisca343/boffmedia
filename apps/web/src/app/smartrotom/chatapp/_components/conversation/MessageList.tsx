"use client";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { minecraftAvatarUrl } from "@boffmedia/asset-paths";
import { intlLocale } from "@boffmedia/ui/locale";
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../../_types/view";
import type { Typer } from "../../_hooks/useChatSocket";
import { dayKey, dayLabel, timeOf } from "../../_utils/format";
import { chatTitle, memberName } from "../../_utils/chat";
import { systemLineText } from "../../_utils/systemLine";
import { keyOf, type RunPos, type SeenInfo } from "../../_utils/thread";
import { Ic } from "../ui";
import { AnnouncementCard } from "./cards";
import { CallRow, Message } from "./Message";

/** Column-reverse scrolls from the bottom: this far up (px) the list is no longer «at the bottom». */
const NEAR_BOTTOM = 80;

/**
 * The thread: «Cargar mensajes anteriores» / «Aquí empieza el chat.», day pills, runs, the
 * «Mensajes nuevos» separator, system lines, the typing bubble. It sticks to the bottom on open and on
 * my own sends; scrolled up, an arriving message shows the «Nuevos mensajes» pill instead.
 */
export function MessageList({
  chat,
  myUuid,
  rows,
  positions,
  firstUnreadKey,
  seen,
  atStart,
  loadingOlder,
  onLoadOlder,
  typers,
  highlight,
  outOfGame,
  onReact,
  onAnswer,
  onDelete,
  onReply,
  onEdit,
  onReport,
  onJump,
  onRetry,
  onDiscard,
  onViewCapture,
  onCall,
  onFlash,
}: {
  chat: ChatVM;
  myUuid: string;
  rows: MsgVM[];
  positions: RunPos[];
  firstUnreadKey: string | null;
  seen: SeenInfo | null;
  atStart: boolean;
  loadingOlder: boolean;
  onLoadOlder: () => void;
  typers: Typer[];
  highlight: string | null;
  outOfGame: boolean;
  onReact: (row: MsgVM, emoji: string) => void;
  onAnswer: (row: MsgVM, answer: "yes" | "no") => void;
  onDelete: (row: MsgVM) => void;
  onReply: (row: MsgVM) => void;
  onEdit: (row: MsgVM) => void;
  onReport: (row: MsgVM) => void;
  onJump: (messageId: number) => void;
  onRetry: (row: MsgVM) => void;
  onDiscard: (row: MsgVM) => void;
  onViewCapture: (key: string) => void;
  onCall: () => void;
  onFlash: (text: string) => void;
}) {
  const t = useTranslations("chatapp");
  const locale = useLocale();
  const scroller = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  const [fresh, setFresh] = useState(false);
  const lastKey = useRef<string | null>(null);
  const isGroup = chat.type === CHAT_TYPE.GROUP;

  const toBottom = useCallback(() => {
    const el = scroller.current;
    if (el) el.scrollTop = 0;
    setFresh(false);
  }, []);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const near = el.scrollTop > -NEAR_BOTTOM;
    setAtBottom(near);
    if (near) setFresh(false);
  };

  // Newest row changed: my own send (or being at the bottom) keeps the view down; otherwise offer the pill.
  const newest = rows.length ? rows[rows.length - 1] : undefined;
  const newestKey = newest ? keyOf(newest) : null;
  useLayoutEffect(() => {
    if (newestKey == null || newestKey === lastKey.current) return;
    const first = lastKey.current === null;
    lastKey.current = newestKey;
    if (first || newest?.uuid === myUuid || atBottom) toBottom();
    else setFresh(true);
  }, [newestKey]);

  useEffect(() => {
    lastKey.current = null;
    setFresh(false);
  }, [chat.id]);

  // Jump to a highlighted row (a search hit, «Ver mensaje», the find bar).
  useEffect(() => {
    if (!highlight) return;
    const el = scroller.current?.querySelector(`[data-mid="${CSS.escape(highlight)}"]`);
    el?.scrollIntoView({ block: "center" });
  }, [highlight, rows.length]);

  const nameOf = (uuid: string) => (uuid === myUuid ? t("info.you") : chat.members.find((m) => m.uuid === uuid)?.username || t("system.someone"));
  const sysText = (content: string) => {
    const line = systemLineText(content, myUuid, nameOf);
    return line ? t(`system.${line.key}`, line.values) : content;
  };

  const emptyChat = rows.length === 0;
  const typingHead = typers[0];

  return (
    <>
      <div className="msgs scroll" ref={scroller} onScroll={onScroll}>
        <div className="col">
          {!atStart && (
            <button type="button" className="btn sm older" disabled={loadingOlder} onClick={onLoadOlder}>
              {loadingOlder && <span className="spin" />}
              {loadingOlder ? t("common.loading") : t("thread.loadOlder")}
            </button>
          )}
          {atStart && emptyChat && <div className="sys">{t("thread.emptyChat", { name: chatTitle(chat, myUuid) })}</div>}
          {atStart && !emptyChat && !(isGroup && chat.createdAt) && <div className="sys">{t("thread.start")}</div>}
          {atStart && isGroup && chat.createdAt && (
            <div className="sys">{t("thread.groupCreated", { date: new Date(chat.createdAt).toLocaleDateString(intlLocale(locale), { day: "numeric", month: "long", year: "numeric" }) })}</div>
          )}
          {rows.map((row, i) => {
            const key = keyOf(row);
            const showDay = i === 0 || dayKey(rows[i - 1].createdAt) !== dayKey(row.createdAt);
            return (
              <Fragment key={key}>
                {showDay && <div className="day">{dayLabel(row.createdAt, t, locale)}</div>}
                {firstUnreadKey === key && (
                  <div className="newsep" role="separator">
                    {t("thread.newMessages")}
                  </div>
                )}
                {row.type === "system" ? (
                  <div className="sys">{sysText(row.content)}</div>
                ) : row.type === "announcement" ? (
                  <AnnouncementCard id={key} content={row.content} time={timeOf(row.createdAt)} highlighted={highlight === key} />
                ) : row.type === "call" ? (
                  <CallRow row={row} myUuid={myUuid} outOfGame={outOfGame} onCall={onCall} />
                ) : (
                  <Message
                    row={row}
                    pos={positions[i] ?? "solo"}
                    chat={chat}
                    myUuid={myUuid}
                    highlighted={highlight === key}
                    menuUp={i >= rows.length - 4}
                    seen={seen}
                    outOfGame={outOfGame}
                    onReact={onReact}
                    onAnswer={onAnswer}
                    onDelete={onDelete}
                    onReply={onReply}
                    onEdit={onEdit}
                    onReport={onReport}
                    onJump={onJump}
                    onRetry={onRetry}
                    onDiscard={onDiscard}
                    onViewCapture={onViewCapture}
                    onFlash={onFlash}
                  />
                )}
              </Fragment>
            );
          })}
          {typingHead && (
            <div className="m gap">
              <span className="av s28">
                <img src={minecraftAvatarUrl(typingHead.uuid)} alt="" />
              </span>
              <div className="stack">
                <div className="b">
                  <span className="dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className="sr" role="status">
                    {t("thread.typing", { name: typingHead.username ?? memberName(chat, typingHead.uuid) })}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      {fresh && !atBottom && (
        <button
          type="button"
          className="btn sm pri"
          style={{ position: "absolute", right: 20, bottom: 84, zIndex: 5, boxShadow: "var(--sh)" }}
          onClick={toBottom}
        >
          <Ic name="down" className="s" />
          {t("thread.newPill")}
        </button>
      )}
    </>
  );
}
