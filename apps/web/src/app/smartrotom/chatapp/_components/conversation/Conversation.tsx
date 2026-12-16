"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useTranslations } from "next-intl";
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../../_types/view";
import { useBlocks } from "../../_hooks/useBlocks";
import type { useChatList } from "../../_hooks/useChatList";
import { useTypers } from "../../_hooks/useChatSocket";
import type { useThread } from "../../_hooks/useThread";
import { selectPresence, usePresenceStore } from "../../_stores/usePresenceStore";
import { latestFrom } from "../../_utils/blocks";
import { chatTitle } from "../../_utils/chat";
import { isMegafonia, parseAnnouncement } from "../../_utils/megafonia";
import { parseMoney } from "../../_utils/money";
import { parseDocument, parseImage, parseVideo, parseWaypoint } from "../../_utils/messageContent";
import { norm } from "../../_utils/search";
import { keyOf } from "../../_utils/thread";
import { ChatAv, Ic, Menu, MenuItem } from "../ui";
import { Composer, ReadOnlyStrip } from "../composer/Composer";
import { MessageList } from "./MessageList";

type Thread = ReturnType<typeof useThread>;
type ChatList = ReturnType<typeof useChatList>;

/** The text a find-in-chat query matches on (what the row shows). */
function rowText(m: MsgVM): string {
  switch (m.type) {
    case "system":
    case "call":
    case "sticker":
      return "";
    case "announcement":
      return parseAnnouncement(m.content).text;
    case "image":
      return parseImage(m.content)?.meta?.caption ?? "";
    case "waypoint":
      return parseWaypoint(m.content)?.name ?? "";
    case "money": {
      const d = parseMoney(m.content);
      return d ? `${d.amount} ${d.concept}`.trim() : "";
    }
    case "document":
      return parseDocument(m.content)?.title ?? "";
    case "video": {
      const v = parseVideo(m.content);
      return v ? `${v.title ?? ""} ${v.url}` : "";
    }
    default:
      return m.content;
  }
}

/**
 * «Llamar»: POSTs the call (CallStatus takes over from the socket); a failure is shown. The same
 * action serves the header, the context panel and the call cards.
 */
export function useCall(chat: ChatVM | null, myUuid: string) {
  const t = useTranslations("chatapp");
  const inGame = useIsMinecraft();
  const guarded = useGuardedSubmit(
    async () => {
      if (chat) await ChatAppService.initiateCall(chat.id, { chatId: chat.id, uuid: myUuid });
    },
    { onError: () => toast.error(t("call.failed")) },
  );
  return { call: () => void guarded.submit(), pending: guarded.isPending, outOfGame: !inGame };
}

/**
 * The conversation pane: header (back on small windows, who, sub line, Llamar, Buscar, Panel, ⋯),
 * find bar, offline strip, the thread and the dock.
 */
export function Conversation({
  chat,
  myUuid,
  username,
  thread,
  list,
  call,
  ctxOpen,
  onToggleCtx,
  onBack,
  inSearch,
  onToggleFind,
  highlight,
  onHighlight,
  offline,
  onReconnect,
  onViewCapture,
  onFlash,
  onBlock,
  onReport,
}: {
  chat: ChatVM;
  myUuid: string;
  username: string | null;
  thread: Thread;
  list: ChatList;
  call: ReturnType<typeof useCall>;
  ctxOpen: boolean;
  onToggleCtx: () => void;
  onBack: () => void;
  inSearch: boolean;
  onToggleFind: () => void;
  highlight: string | null;
  onHighlight: (key: string | null) => void;
  offline: boolean;
  onReconnect: () => void;
  onViewCapture: (key: string) => void;
  onFlash: (text: string, undo?: () => void) => void;
  onBlock: (uuid: string, name: string) => void;
  onReport: (row: MsgVM) => void;
}) {
  const t = useTranslations("chatapp");
  const outOfGame = call.outOfGame;
  const isDm = chat.type === CHAT_TYPE.DIRECT;
  const isGroup = chat.type === CHAT_TYPE.GROUP;
  const isMega = isMegafonia(chat);
  const name = chatTitle(chat, myUuid);
  const peer = isDm ? chat.members.find((m) => m.uuid !== myUuid) : undefined;
  const peerPresence = usePresenceStore(selectPresence(peer?.uuid));
  const presence = usePresenceStore((s) => s.byUuid);
  const typers = useTypers(chat.id, myUuid);
  const blocks = useBlocks();
  const peerBlocked = blocks.isBlocked(peer?.uuid);
  const reportable = peer ? latestFrom(thread.rows, peer.uuid) : null;
  const [menu, setMenu] = useState(false);
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const [reply, setReply] = useState<MsgVM | null>(null);
  const [editing, setEditing] = useState<MsgVM | null>(null);
  const [jumpKey, setJumpKey] = useState<string | null>(null);
  const jumpTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const playing = isGroup ? chat.members.filter((m) => m.uuid !== myUuid && presence[m.uuid] === "ingame").length : 0;
  const typingDm = isDm && typers.length > 0;
  const sub = typingDm
    ? t("status.typing")
    : isDm
      ? t(`people.status.${peerPresence}`)
      : isGroup
        ? t("conv.groupSub", { members: chat.members.length, playing })
        : isMega
          ? t("conv.megafoniaSub")
          : t("conv.savedSub");
  const canCall = isDm || isGroup;

  // ---- find in chat
  const hits = useMemo(() => {
    const f = norm(q.trim());
    return f ? thread.rows.filter((r) => norm(rowText(r)).includes(f)).map(keyOf) : [];
  }, [q, thread.rows]);
  const at = hits.length ? Math.min(idx, hits.length - 1) : 0;

  useEffect(() => {
    if (!inSearch) {
      setQ("");
      setIdx(0);
    }
  }, [inSearch]);

  const goTo = (i: number) => {
    if (!hits.length) return;
    const n = (i + hits.length) % hits.length;
    setIdx(n);
    onHighlight(hits[n]);
  };

  // A reply or an edit belongs to the chat it was started in.
  useEffect(() => {
    setReply(null);
    setEditing(null);
    setJumpKey(null);
  }, [chat.id]);
  useEffect(() => () => {
    if (jumpTimer.current) clearTimeout(jumpTimer.current);
  }, []);

  /** A quote was tapped: scroll to the original (loading older pages if needed) and highlight it. */
  const jumpToQuoted = async (messageId: number) => {
    const key = await thread.jumpTo(messageId);
    if (!key) return;
    if (jumpTimer.current) clearTimeout(jumpTimer.current);
    setJumpKey(key);
    jumpTimer.current = setTimeout(() => setJumpKey(null), 2200);
  };

  const remove = (row: MsgVM) => {
    const key = thread.deleteForAll(row);
    if (key) onFlash(t("message.deleted"), () => thread.undoDelete(key));
  };

  const findCount = !q.trim() ? "" : hits.length ? t("conv.findCount", { n: at + 1, total: hits.length }) : t("conv.findNone");

  return (
    <>
      <header className="cv-top">
        <button type="button" className="ibtn back" aria-label={t("conv.backToInbox")} onClick={onBack}>
          <Ic name="back" />
        </button>
        <button
          type="button"
          className="who"
          aria-label={isMega ? name : t("conv.openContext", { name })}
          tabIndex={isMega ? -1 : undefined}
          onClick={isMega ? undefined : onToggleCtx}
        >
          <ChatAv chat={chat} myUuid={myUuid} size="s36" />
          <span style={{ minWidth: 0 }}>
            <span
              role="heading"
              aria-level={2}
              style={{ display: "block", font: "700 16.5px/1.2 var(--fd)", letterSpacing: "-.01em", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
            >
              {name}
            </span>
            <span className={`sub${typingDm ? " typing" : ""}`}>{sub}</span>
          </span>
        </button>
        <div className="acts">
          {canCall && (
            <button
              type="button"
              className="ibtn"
              aria-label={t("actions.call")}
              title={outOfGame ? t("call.outOfGame") : t("call.title")}
              disabled={outOfGame || call.pending}
              onClick={call.call}
            >
              <Ic name="phone" />
            </button>
          )}
          <button
            type="button"
            className="ibtn hide-s"
            aria-label={t("conversation.searchChat")}
            title={t("conversation.searchChat")}
            aria-pressed={inSearch}
            onClick={onToggleFind}
          >
            <Ic name="search" />
          </button>
          {!isMega && (
            <button type="button" className="ibtn" aria-label={t("conv.contextPanel")} title={t("conv.contextPanel")} aria-pressed={ctxOpen} onClick={onToggleCtx}>
              <Ic name="panel" />
            </button>
          )}
          <button type="button" className="ibtn" aria-label={t("conv.moreOptions")} aria-expanded={menu} onClick={() => setMenu((v) => !v)}>
            <Ic name="more" />
          </button>
          {menu && (
            <Menu onClose={() => setMenu(false)}>
              <MenuItem
                icon="pin"
                onClick={() => {
                  setMenu(false);
                  list.togglePin(chat.id, !chat.pinned);
                }}
              >
                {chat.pinned ? t("row.unpin") : t("row.pin")}
              </MenuItem>
              <MenuItem
                icon={chat.muted ? "bell" : "belloff"}
                onClick={() => {
                  setMenu(false);
                  list.toggleMute(chat.id, !chat.muted);
                }}
              >
                {chat.muted ? t("row.unmute") : t("row.mute")}
              </MenuItem>
              {isDm && peer && (
                <>
                  <MenuItem
                    icon="block"
                    className={peerBlocked ? undefined : "bad"}
                    onClick={() => {
                      setMenu(false);
                      if (peerBlocked) void blocks.unblock(peer.uuid, name);
                      else onBlock(peer.uuid, name);
                    }}
                  >
                    {peerBlocked ? t("block.unblock") : t("block.block")}
                  </MenuItem>
                  <MenuItem
                    icon="flag"
                    disabled={!reportable}
                    title={reportable ? undefined : t("report.noMessage")}
                    onClick={() => {
                      setMenu(false);
                      if (reportable) onReport(reportable);
                    }}
                  >
                    {t("report.player")}
                  </MenuItem>
                </>
              )}
            </Menu>
          )}
        </div>
      </header>
      {inSearch && (
        <div className="findbar">
          <label className="field">
            <Ic name="search" className="s" />
            <span className="sr">{t("conv.findLabel")}</span>
            <input
              type="search"
              autoFocus
              placeholder={t("conv.findLabel")}
              value={q}
              onChange={(e) => {
                const v = e.target.value;
                setQ(v);
                const f = norm(v.trim());
                const keys = f ? thread.rows.filter((r) => norm(rowText(r)).includes(f)).map(keyOf) : [];
                setIdx(Math.max(0, keys.length - 1));
                onHighlight(keys.length ? keys[keys.length - 1] : null);
              }}
            />
          </label>
          <span className="n" role="status">
            {findCount}
          </span>
          <button type="button" className="ibtn sm" aria-label={t("conv.findPrev")} disabled={hits.length === 0} onClick={() => goTo(at - 1)}>
            <Ic name="up" className="s" />
          </button>
          <button type="button" className="ibtn sm" aria-label={t("conv.findNext")} disabled={hits.length === 0} onClick={() => goTo(at + 1)}>
            <Ic name="down" className="s" />
          </button>
          <button type="button" className="ibtn sm" aria-label={t("conv.findClose")} onClick={onToggleFind}>
            <Ic name="x" className="s" />
          </button>
        </div>
      )}
      {offline && (
        <div className="strip" role="status">
          <Ic name="wifioff" className="s" />
          <span>{t("conv.offline")}</span>
          <button type="button" className="btn sm" onClick={onReconnect}>
            {t("common.retry")}
          </button>
        </div>
      )}
      <MessageList
        chat={chat}
        myUuid={myUuid}
        rows={thread.rows}
        positions={thread.positions}
        firstUnreadKey={thread.firstUnreadKey}
        seen={thread.seen}
        atStart={thread.atStart}
        loadingOlder={thread.loadingOlder}
        onLoadOlder={() => void thread.loadOlder()}
        typers={typers}
        highlight={jumpKey ?? highlight}
        outOfGame={outOfGame}
        onReact={thread.react}
        onAnswer={thread.answer}
        onDelete={remove}
        onReply={(row) => {
          setEditing(null);
          setReply(row);
        }}
        onEdit={(row) => {
          setReply(null);
          setEditing(row);
        }}
        onReport={onReport}
        onJump={(id) => void jumpToQuoted(id)}
        onRetry={thread.retry}
        onDiscard={thread.discard}
        onViewCapture={onViewCapture}
        onCall={call.call}
        onFlash={(text) => onFlash(text)}
      />
      {isMega ? (
        <ReadOnlyStrip chat={chat} onToggleMute={() => list.toggleMute(chat.id, !chat.muted)} />
      ) : peerBlocked ? (
        <div className="dock">
          <div className="dockin">
            <div className="ro">
              <Ic name="block" />
              <span>{t("block.strip", { name })}</span>
              <button type="button" className="btn sm" disabled={blocks.pending} onClick={() => peer && void blocks.unblock(peer.uuid, name)}>
                {t("block.unblock")}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <Composer
          key={chat.id}
          chat={chat}
          myUuid={myUuid}
          username={username}
          onSend={thread.send}
          reply={reply}
          onCancelReply={() => setReply(null)}
          editing={editing}
          onCancelEdit={() => setEditing(null)}
          onEdit={thread.edit}
          onMoneySent={(row) => thread.receive(chat.id, row)}
        />
      )}
    </>
  );
}
