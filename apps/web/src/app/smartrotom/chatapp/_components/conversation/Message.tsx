"use client";
import { useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@boffmedia/ui/locale";
import { minecraftAvatarUrl } from "@boffmedia/asset-paths";
import { cn } from "@/lib/utils";
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../../_types/view";
import { REACTION_SET } from "../../_data/pickers";
import { memberName } from "../../_utils/chat";
import { timeOf } from "../../_utils/format";
import { quoteText } from "../../_utils/quote";
import { parseMeet } from "../../_utils/meet";
import { parseMoney } from "../../_utils/money";
import { isPokePending, parsePoke } from "../../_utils/poke";
import { parseCall, parseDocument, parseImage, parseVideo, parseWaypoint } from "../../_utils/messageContent";
import { useLongPress } from "../../_hooks/useLongPress";
import { keyOf, type RunPos, type SeenInfo } from "../../_utils/thread";
import { Ic, Menu, MenuItem, type IconName } from "../ui";
import { CallCard, CaptureCard, MeetCard, MoneyCard, NoteCard, PlaceCard, PokeCard, PokePendingCard, VideoCard } from "./cards";

const TEXT_KINDS = new Set(["text", "chat"]);

/** Time plus, on my own messages, the send state: clock (Enviando / queued), one tick, two ticks, seen. */
function Meta({ row, mine, out }: { row: MsgVM; mine: boolean; out?: boolean }) {
  const t = useTranslations("chatapp");
  let status: { key: string; icon: IconName; label: string } | null = null;
  if (mine && row.send !== "failed") {
    if (row.send === "queued") status = { key: "pending", icon: "clock", label: t("message.status.pending") };
    else if (row.send === "sending") status = { key: "sending", icon: "clock", label: t("message.status.sending") };
    else if (row.status === "read") status = { key: "seen", icon: "checks", label: t("message.status.seen") };
    else if (row.status === "delivered") status = { key: "delivered", icon: "checks", label: t("message.status.delivered") };
    else status = { key: "sent", icon: "check", label: t("message.status.sent") };
  }
  return (
    <span className={cn("meta", out && "out")}>
      {row.editedAt && <span>{t("message.edited")} ·</span>}
      <span>{timeOf(row.createdAt)}</span>
      {status && (
        <>
          <span className={cn("stt", status.key)}>
            <Ic name={status.icon} className="xs" />
          </span>
          <span className="sr">{status.label}</span>
        </>
      )}
    </span>
  );
}

/** The quoted message of a reply: a tap jumps to the original; a deleted original reads «Mensaje eliminado». */
function Quote({ row, chat, myUuid, onJump }: { row: MsgVM; chat: ChatVM; myUuid: string; onJump: (messageId: number) => void }) {
  const t = useTranslations("chatapp");
  const locale = intlLocale(useLocale());
  const q = row.replyTo;
  if (!q) return null;
  if (q.deleted) {
    return (
      <div className="q">
        <span>{t("message.deleted")}</span>
      </div>
    );
  }
  const who = q.senderUuid === myUuid ? t("preview.you") : q.senderUuid ? memberName(chat, q.senderUuid) : "";
  return (
    <button type="button" className="q" aria-label={t("message.jumpToOriginal")} onClick={() => onJump(q.id)}>
      <b>{who}</b>
      <span>{quoteText(q, t, locale)}</span>
    </button>
  );
}

/** One message of the thread: bubble or card, hover tools (react, menu), reactions, send state, Visto. */
export function Message({
  row,
  pos,
  chat,
  myUuid,
  highlighted,
  menuUp,
  seen,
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
  onFlash,
}: {
  row: MsgVM;
  pos: RunPos;
  chat: ChatVM;
  myUuid: string;
  highlighted: boolean;
  menuUp: boolean;
  seen: SeenInfo | null;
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
  onFlash: (text: string) => void;
}) {
  const t = useTranslations("chatapp");
  const [rxOpen, setRxOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const lp = useLongPress(() => {
    setRxOpen(false);
    setMenuOpen(true);
  });
  const mine = row.uuid === myUuid;
  const isGroup = chat.type === CHAT_TYPE.GROUP;
  const key = keyOf(row);
  const first = pos === "first" || pos === "solo";
  const last = pos === "last" || pos === "solo";
  const showHead = isGroup && !mine && last;
  const name = memberName(chat, row.uuid);
  const foot = <Meta row={row} mine={mine} />;
  const settled = row.id != null && !row.send;
  const canCopy = TEXT_KINDS.has(row.type) || row.type === "emoji";
  const canEdit = mine && row.type === "text";
  const quote = row.replyTo ? <Quote row={row} chat={chat} myUuid={myUuid} onJump={onJump} /> : null;

  const copy = () => {
    setMenuOpen(false);
    void navigator.clipboard?.writeText(row.content);
    onFlash(t("message.copied"));
  };

  let body: ReactNode;
  switch (row.type) {
    case "text":
    case "chat":
      body = (
        <div className="b">
          {quote}
          <span className="txt">{row.content}</span>
          <Meta row={row} mine={mine} />
        </div>
      );
      break;
    case "emoji":
      body = (
        <>
          <div className="big">{row.content}</div>
          <Meta row={row} mine={mine} out />
        </>
      );
      break;
    case "sticker":
      body = (
        <>
          <img className="stk" src={row.content} alt={t("message.stickerAlt")} />
          <Meta row={row} mine={mine} out />
        </>
      );
      break;
    case "image": {
      const d = parseImage(row.content);
      body = d ? <CaptureCard data={d} foot={foot} onOpen={() => onViewCapture(key)} /> : null;
      break;
    }
    case "waypoint": {
      const d = parseWaypoint(row.content);
      body = d ? <PlaceCard data={d} foot={foot} outOfGame={outOfGame} onFlash={onFlash} /> : null;
      break;
    }
    case "meet": {
      const d = parseMeet(row.content);
      body = d ? (
        <MeetCard
          data={d}
          answers={row.answers ?? { yes: [row.uuid], no: [] }}
          myUuid={myUuid}
          nameOf={(uuid) => (uuid === myUuid ? t("search.you") : memberName(chat, uuid))}
          canAnswer={settled}
          foot={foot}
          onAnswer={(a) => onAnswer(row, a)}
        />
      ) : null;
      break;
    }
    case "money": {
      const d = parseMoney(row.content);
      const who = (uuid: string) => (uuid === myUuid ? t("search.you") : memberName(chat, uuid));
      body = d ? <MoneyCard data={d} fromName={who(d.fromUuid)} toName={who(d.toUuid)} at={row.createdAt} foot={foot} /> : null;
      break;
    }
    case "poke": {
      const d = parsePoke(row.content);
      body = d ? (
        <PokeCard data={d} myUuid={myUuid} ownerName={memberName(chat, d.ownerUuid)} foot={foot} />
      ) : isPokePending(row.content) ? (
        <PokePendingCard foot={foot} />
      ) : null;
      break;
    }
    case "document": {
      const d = parseDocument(row.content);
      body = d ? <NoteCard data={d} foot={foot} /> : null;
      break;
    }
    case "video": {
      const d = parseVideo(row.content);
      body = d ? <VideoCard data={d} foot={foot} /> : null;
      break;
    }
    default:
      body = null;
  }
  if (!body) {
    body = (
      <div className="b">
        <span className="txt" style={{ color: "var(--txt2)" }}>
          {t("message.unsupported")}
        </span>
        <Meta row={row} mine={mine} />
      </div>
    );
  }

  return (
    <div className={cn("m", mine && "me", first && "gap", `p-${pos}`, highlighted && "hl")} data-mid={key}
      {...(settled ? lp.handlers : {})}
      onClickCapture={(e) => {
        if (lp.consumeClick()) {
          e.preventDefault();
          e.stopPropagation();
        }
      }}
    >
      {showHead && (
        <span className="av s28">
          <img src={minecraftAvatarUrl(row.uuid)} alt="" />
        </span>
      )}
      {isGroup && !mine && !showHead && <span className="hgap" />}
      <div className="stack">
        {isGroup && !mine && first && <span className="who">{name}</span>}
        {!TEXT_KINDS.has(row.type) && quote}
        {body}
        {row.reactions.length > 0 && (
          <div className="rx">
            {row.reactions.map((x) => {
              const minePressed = x.by.includes(myUuid);
              return (
                <button
                  key={x.emoji}
                  type="button"
                  aria-pressed={minePressed}
                  aria-label={t(minePressed ? "message.reactionRemove" : "message.reactionAdd", { emoji: x.emoji, count: x.by.length })}
                  onClick={() => onReact(row, x.emoji)}
                >
                  <span>{x.emoji}</span>
                  <span className="n">{x.by.length}</span>
                </button>
              );
            })}
          </div>
        )}
        {row.send === "failed" && (
          <span className="meta out">
            <Ic name="warning" className="xs" />
            <span className="fail">{t("message.failed")}</span>
            <button type="button" className="btn sm" onClick={() => onRetry(row)}>
              {t("common.retry")}
            </button>
            <button type="button" className="btn sm" onClick={() => onDiscard(row)}>
              {t("message.discard")}
            </button>
          </span>
        )}
        {seen && seen.key === key && (
          <div className="seen">
            {seen.readBy.slice(0, 3).map((u) => (
              <span key={u} className="av s20">
                <img src={minecraftAvatarUrl(u)} alt={memberName(chat, u)} />
              </span>
            ))}
            <span>{chat.type === CHAT_TYPE.GROUP ? t("message.seenBy", { count: seen.readBy.length }) : t("message.seen")}</span>
          </div>
        )}
      </div>
      {settled && (
        <div className={cn("tools", (rxOpen || menuOpen) && "on")}>
          <button type="button" className="ibtn" aria-label={t("message.reply")} title={t("message.reply")} onClick={() => { setRxOpen(false); setMenuOpen(false); onReply(row); }}>
            <Ic name="reply" className="s" />
          </button>
          <button type="button" className="ibtn" aria-label={t("message.react")} aria-expanded={rxOpen} onClick={() => { setMenuOpen(false); setRxOpen((v) => !v); }}>
            <Ic name="smile" className="s" />
          </button>
          <button type="button" className="ibtn" aria-label={t("message.more")} aria-expanded={menuOpen} onClick={() => { setRxOpen(false); setMenuOpen((v) => !v); }}>
            <Ic name="more" className="s" />
          </button>
          {rxOpen && (
            <Menu role="group" label={t("message.reactions")} className={cn("quick", menuUp && "up")} onClose={() => setRxOpen(false)}>
              {REACTION_SET.map((e) => (
                <button
                  key={e}
                  type="button"
                  aria-label={t("message.reactWith", { emoji: e })}
                  onClick={() => {
                    setRxOpen(false);
                    onReact(row, e);
                  }}
                >
                  {e}
                </button>
              ))}
            </Menu>
          )}
          {menuOpen && (
            <Menu className={cn(menuUp && "up")} onClose={() => setMenuOpen(false)}>
              <MenuItem
                icon="smile"
                className="only-touch"
                onClick={() => {
                  setMenuOpen(false);
                  setRxOpen(true);
                }}
              >
                {t("message.react")}
              </MenuItem>
              <MenuItem
                icon="reply"
                onClick={() => {
                  setMenuOpen(false);
                  onReply(row);
                }}
              >
                {t("message.reply")}
              </MenuItem>
              {canEdit && (
                <MenuItem
                  icon="edit"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(row);
                  }}
                >
                  {t("message.edit")}
                </MenuItem>
              )}
              {canCopy && (
                <MenuItem icon="copy" onClick={copy}>
                  {t("message.copyText")}
                </MenuItem>
              )}
              {mine && (
                <MenuItem
                  icon="trash"
                  className="bad"
                  onClick={() => {
                    setMenuOpen(false);
                    onDelete(row);
                  }}
                >
                  {t("message.deleteForAll")}
                </MenuItem>
              )}
              {!mine && (
                <MenuItem
                  icon="flag"
                  className="bad"
                  onClick={() => {
                    setMenuOpen(false);
                    onReport(row);
                  }}
                >
                  {t("message.report")}
                </MenuItem>
              )}
            </Menu>
          )}
        </div>
      )}
    </div>
  );
}

/** A call row: the centred call card (Llamar / Devolver). */
export function CallRow({ row, myUuid, outOfGame, onCall }: { row: MsgVM; myUuid: string; outOfGame: boolean; onCall: () => void }) {
  return (
    <CallCard
      id={keyOf(row)}
      mine={row.uuid === myUuid}
      secs={parseCall(row.content)?.duration ?? 0}
      time={timeOf(row.createdAt)}
      outOfGame={outOfGame}
      onCall={onCall}
    />
  );
}
