"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../../_types/view";
import { selectPresence, usePresenceStore } from "../../_stores/usePresenceStore";
import { useBlocks } from "../../_hooks/useBlocks";
import { latestFrom } from "../../_utils/blocks";
import { chatTitle, memberName } from "../../_utils/chat";
import { ChatAv, Ic, PlayerAv } from "../ui";
import { SharedInChat } from "./SharedInChat";

const ARMED_MS = 4000;

function MemberRow({ uuid, name, me }: { uuid: string; name: string; me: boolean }) {
  const t = useTranslations("chatapp");
  const presence = usePresenceStore(selectPresence(uuid));
  return (
    <div className="mem">
      <PlayerAv uuid={uuid} size="s36" />
      <span className="tx">
        <b>{me ? t("info.you") : name}</b>
        <span className={`pw ${presence === "ingame" ? "game" : presence === "online" ? "web" : ""}`}>{t(`people.status.${presence}`)}</span>
      </span>
    </div>
  );
}

/**
 * The context panel: docked from 1280 px, a sheet with a scrim below. Identity, quick actions
 * (Llamar, Buscar, Silenciar, Fijar), the members of a group (read only), what the chat shared and,
 * for groups, «Salir del grupo» behind a second press.
 */
export function ContextPanel({
  chat,
  myUuid,
  rows,
  outOfGame,
  sheet,
  onClose,
  onCall,
  onFind,
  onTogglePin,
  onToggleMute,
  onJump,
  onViewCapture,
  onFlash,
  onLeave,
  onBlock,
  onReport,
}: {
  chat: ChatVM;
  myUuid: string;
  rows: MsgVM[];
  outOfGame: boolean;
  /** Narrow window: the panel is a sheet over the thread (Escape closes it). */
  sheet: boolean;
  onClose: () => void;
  onCall: () => void;
  onFind: () => void;
  onTogglePin: () => void;
  onToggleMute: () => void;
  onJump: (key: string) => void;
  onViewCapture: (key: string) => void;
  onFlash: (text: string) => void;
  onLeave: () => void;
  onBlock: (uuid: string, name: string) => void;
  onReport: (row: MsgVM) => void;
}) {
  const t = useTranslations("chatapp");
  const isDm = chat.type === CHAT_TYPE.DIRECT;
  const isGroup = chat.type === CHAT_TYPE.GROUP;
  const name = chatTitle(chat, myUuid);
  const peer = isDm ? chat.members.find((m) => m.uuid !== myUuid) : undefined;
  const peerPresence = usePresenceStore(selectPresence(peer?.uuid));
  const [armed, setArmed] = useState(false);
  const blocks = useBlocks();
  const peerBlocked = blocks.isBlocked(peer?.uuid);
  const reportable = peer ? latestFrom(rows, peer.uuid) : null;
  const canCall = isDm || isGroup;
  const title = isDm ? t("info.contactInfo") : isGroup ? t("info.groupInfo") : t("ctx.saved");
  const sub = isDm ? t(`people.status.${peerPresence}`) : isGroup ? t("status.members", { count: chat.members.length }) : t("status.onlyYou");

  // The second press must come soon, and never carries over to another chat.
  useEffect(() => setArmed(false), [chat.id]);
  useEffect(() => {
    if (!armed) return;
    const id = setTimeout(() => setArmed(false), ARMED_MS);
    return () => clearTimeout(id);
  }, [armed]);

  // The sheet closes on Escape (the docked panel stays).
  useEffect(() => {
    if (!sheet) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [sheet, onClose]);

  return (
    <>
      <button type="button" className="ctx-scrim" aria-label={t("ctx.closeScrim")} onClick={onClose} />
      <aside className="ctx" aria-label={t("ctx.label")}>
        <div className="cx-top">
          <h3>{title}</h3>
          <button type="button" className="ibtn" aria-label={t("ctx.close")} onClick={onClose}>
            <Ic name="x" />
          </button>
        </div>
        <div className="cx-body scroll">
          <div className="idc">
            <ChatAv chat={chat} myUuid={myUuid} size="s72" />
            <div className="tx">
              <div className="edit">
                <h4>{name}</h4>
              </div>
              <span className={`pw ${isDm && peerPresence === "ingame" ? "game" : isDm && peerPresence === "online" ? "web" : ""}`}>{sub}</span>
            </div>
          </div>

          <div className="qa">
            {canCall && (
              <button type="button" disabled={outOfGame} onClick={onCall}>
                <Ic name="phone" />
                {t("actions.call")}
              </button>
            )}
            <button type="button" onClick={onFind}>
              <Ic name="search" />
              {t("common.search")}
            </button>
            <button type="button" aria-pressed={!!chat.muted} onClick={onToggleMute}>
              <Ic name={chat.muted ? "belloff" : "bell"} />
              {chat.muted ? t("ctx.muted") : t("ctx.mute")}
            </button>
            <button type="button" aria-pressed={!!chat.pinned} onClick={onTogglePin}>
              <Ic name="pin" />
              {chat.pinned ? t("ctx.pinned") : t("ctx.pin")}
            </button>
          </div>
          {canCall && outOfGame && (
            <p className="note" style={{ marginTop: -10 }}>
              {t("ctx.callReason")}
            </p>
          )}

          {isGroup && (
            <section className="blk">
              <h5>
                {t("ctx.members")}
                <span className="n">{chat.members.length}</span>
              </h5>
              {chat.members.map((m) => (
                <MemberRow key={m.uuid} uuid={m.uuid} name={memberName(chat, m.uuid)} me={m.uuid === myUuid} />
              ))}
            </section>
          )}

          <SharedInChat chat={chat} myUuid={myUuid} rows={rows} onJump={onJump} onViewCapture={onViewCapture} onFlash={onFlash} />

          {isDm && peer && (
            <div className="danger">
              <button
                type="button"
                className="btn bad wide"
                disabled={blocks.pending}
                onClick={() => (peerBlocked ? void blocks.unblock(peer.uuid, name) : onBlock(peer.uuid, name))}
              >
                <Ic name="block" className="s" />
                {peerBlocked ? t("block.unblock") : t("block.block")}
              </button>
              <button type="button" className="btn wide" disabled={!reportable} onClick={() => reportable && onReport(reportable)}>
                <Ic name="flag" className="s" />
                {t("report.player")}
              </button>
              {!reportable && <p className="note">{t("report.noMessage")}</p>}
            </div>
          )}

          {isGroup && (
            <div className="danger">
              <button
                type="button"
                className="btn bad wide"
                onClick={() => {
                  if (!armed) {
                    setArmed(true);
                    return;
                  }
                  setArmed(false);
                  onLeave();
                }}
              >
                <Ic name="logout" className="s" />
                {armed ? t("ctx.leaveConfirm") : t("ctx.leave")}
              </button>
              {armed && <p className="note">{t("ctx.leaveNote")}</p>}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
