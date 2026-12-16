"use client";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "react-toastify";
import { ApiErrorCode } from "@boffmedia/shared/error-codes";
import { SetMemberRoleDto } from "@boffmedia/shared";
import { ApiError } from "@/services/boffAPI";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { CHAT_TYPE, type ChatMemberVM, type ChatVM, type MsgVM } from "../../_types/view";
import { selectPresence, usePresenceStore } from "../../_stores/usePresenceStore";
import { useBlocks } from "../../_hooks/useBlocks";
import { CHATS_KEY, patchChat } from "../../_hooks/useChatList";
import { usePeople, type Person } from "../../_hooks/usePeople";
import type { UndoQueue } from "../../_hooks/useUndo";
import { latestFrom } from "../../_utils/blocks";
import { chatTitle, memberName } from "../../_utils/chat";
import { addCandidates, isAdminOf, mustNameAdminFirst } from "../../_utils/members";
import { ChatAv, Ic, Menu, MenuItem, PlayerAv } from "../ui";
import { SharedInChat } from "./SharedInChat";

const ARMED_MS = 4000;

interface MemberActions {
  onWrite: () => void;
  onToggleAdmin: () => void;
  onRemove: () => void;
}

/** One member: name, an «Admin» badge, presence and, for an admin looking at someone else, the options menu. */
function MemberRow({
  uuid,
  name,
  me,
  admin,
  menu,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
}: {
  uuid: string;
  name: string;
  me: boolean;
  admin: boolean;
  /** Present when I can manage this member. */
  menu?: MemberActions;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
}) {
  const t = useTranslations("chatapp");
  const presence = usePresenceStore(selectPresence(uuid));
  const shown = me ? t("info.you") : name;
  const run = (fn: () => void) => () => {
    onCloseMenu();
    fn();
  };
  return (
    <div className="mem">
      <PlayerAv uuid={uuid} size="s36" />
      <span className="tx">
        <b>
          {shown}
          {admin && (
            <span className="tag ink">
              <Ic name="shield" className="xs" />
              {t("ctx.adminBadge")}
            </span>
          )}
        </b>
        <span className={`pw ${presence === "ingame" ? "game" : presence === "online" ? "web" : ""}`}>{t(`people.status.${presence}`)}</span>
      </span>
      {menu && (
        <>
          <button type="button" className="ibtn sm" aria-label={t("ctx.memberOptions", { name: shown })} aria-expanded={menuOpen} onClick={onToggleMenu}>
            <Ic name="more" className="s" />
          </button>
          {menuOpen && (
            <Menu label={t("ctx.memberOptions", { name: shown })} onClose={onCloseMenu}>
              <MenuItem icon="message" onClick={run(menu.onWrite)}>
                {t("ctx.write")}
              </MenuItem>
              <MenuItem icon="shield" onClick={run(menu.onToggleAdmin)}>
                {admin ? t("ctx.removeAdmin") : t("ctx.makeAdmin")}
              </MenuItem>
              <MenuItem icon="logout" className="bad" onClick={run(menu.onRemove)}>
                {t("ctx.removeMember")}
              </MenuItem>
            </Menu>
          )}
        </>
      )}
    </div>
  );
}

/** «Añadir»: up to five people who are not in the group and whom I have not blocked. */
function AddList({ chat, myUuid, blocked, busy, onAdd }: { chat: ChatVM; myUuid: string; blocked: ReadonlySet<string>; busy: boolean; onAdd: (p: Person) => void }) {
  const t = useTranslations("chatapp");
  const { groups, isLoading } = usePeople(myUuid, "");
  const candidates = addCandidates(
    groups.flatMap((g) => g.people),
    chat.members.map((m) => m.uuid),
    blocked,
  );
  return (
    <div className="addlist" style={{ display: "flex", flexDirection: "column", gap: 4, margin: "0 0 8px", padding: 8, borderRadius: 10, border: "1px solid var(--line)" }}>
      {isLoading && <span className="note">{t("common.loading")}</span>}
      {!isLoading && candidates.length === 0 && <span className="note">{t("ctx.addNobody")}</span>}
      {candidates.map((p) => (
        <button key={p.uuid} type="button" className="prow" style={{ minHeight: 44, padding: "4px 6px" }} disabled={busy} onClick={() => onAdd(p)}>
          <PlayerAv uuid={p.uuid} size="s28" />
          <span className="nm">{p.username}</span>
          <span className="tag ink">{t("ctx.add")}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * The context panel: docked from 1280 px, a sheet with a scrim below. Identity, quick actions
 * (Llamar, Buscar, Silenciar, Fijar), the members of a group (admins rename, add, make admin and remove
 * them), what the chat shared and, for groups, «Salir del grupo» behind a second press.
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
  undo,
  onWrite,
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
  onFlash: (text: string, undo?: () => void) => void;
  /** The ChatApp-level undo queue (a removal waits 5 s so Deshacer can cancel it). */
  undo: Pick<UndoQueue, "schedule" | "cancel">;
  /** Opens (or creates) the direct chat with a member. */
  onWrite: (uuid: string, name: string) => void;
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
  const qc = useQueryClient();
  const [renaming, setRenaming] = useState(false);
  const [nameVal, setNameVal] = useState("");
  const [adding, setAdding] = useState(false);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const blocks = useBlocks();
  const amAdmin = isGroup && isAdminOf(chat, myUuid);
  const peerBlocked = blocks.isBlocked(peer?.uuid);
  const reportable = peer ? latestFrom(rows, peer.uuid) : null;
  const canCall = isDm || isGroup;
  const title = isDm ? t("info.contactInfo") : isGroup ? t("info.groupInfo") : t("ctx.saved");
  const sub = isDm ? t(`people.status.${peerPresence}`) : isGroup ? t("status.members", { count: chat.members.length }) : t("status.onlyYou");

  // The second press must come soon, and never carries over to another chat.
  useEffect(() => {
    setArmed(false);
    setRenaming(false);
    setAdding(false);
    setMenuFor(null);
  }, [chat.id]);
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

  const refresh = () => qc.invalidateQueries({ queryKey: CHATS_KEY });
  const failText = (e: unknown, fallback: string) => (e instanceof ApiError && e.code === ApiErrorCode.CHAT_GROUP_NO_ACCESS ? t("ctx.adminOnly") : fallback);

  const saveName = async () => {
    const next = nameVal.trim();
    if (!next || next === chat.name) {
      setRenaming(false);
      return;
    }
    setBusy(true);
    try {
      await ChatAppService.renameGroup(chat.id, { name: next });
      patchChat(qc, chat.id, (c) => ({ ...c, name: next }));
      void refresh();
      setRenaming(false);
    } catch (e) {
      toast.error(failText(e, t("ctx.renameFailed")));
    } finally {
      setBusy(false);
    }
  };

  const addMember = async (p: Person) => {
    setBusy(true);
    try {
      await ChatAppService.addMemberToGroup(chat.id, { groupId: chat.id, uuid: p.uuid, requestingUserUuid: myUuid });
      await refresh();
      onFlash(t("ctx.addDone", { name: p.username }));
    } catch (e) {
      toast.error(failText(e, t("ctx.addFailed", { name: p.username })));
    } finally {
      setBusy(false);
    }
  };

  const toggleAdmin = async (m: ChatMemberVM, name: string) => {
    const role = m.role === "admin" ? SetMemberRoleDto.role.MEMBER : SetMemberRoleDto.role.ADMIN;
    try {
      await ChatAppService.setMemberRole(chat.id, m.uuid, { role });
      await refresh();
    } catch (e) {
      toast.error(e instanceof ApiError && e.statusCode === 409 && e.userMessage ? e.userMessage : failText(e, t("ctx.roleFailed", { name })));
    }
  };

  // Quitar del grupo: the member leaves the list at once; the call waits 5 s so Deshacer can cancel it.
  const removeMember = (uuid: string, name: string) => {
    const before = chat.members;
    const key = `remove:${chat.id}:${uuid}`;
    patchChat(qc, chat.id, (c) => ({ ...c, members: c.members.filter((m) => m.uuid !== uuid) }));
    undo.schedule(key, {
      commit: async () => {
        try {
          await ChatAppService.removeMemberFromGroup(chat.id, uuid, { groupId: chat.id, uuid, requestingUserUuid: myUuid });
          void refresh();
        } catch (e) {
          toast.error(failText(e, t("ctx.memberRemoveFailed", { name })));
          throw e;
        }
      },
      revert: () => {
        patchChat(qc, chat.id, (c) => ({ ...c, members: before }));
        void refresh();
      },
    });
    onFlash(t("ctx.memberRemoved", { name }), () => undo.cancel(key));
  };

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
              {renaming ? (
                <form
                  className="edit"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void saveName();
                  }}
                >
                  <label className="field" style={{ flex: 1, height: 36 }}>
                    <span className="sr">{t("ctx.renameField")}</span>
                    <input
                      type="text"
                      value={nameVal}
                      maxLength={60}
                      autoFocus
                      onChange={(e) => setNameVal(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          e.stopPropagation();
                          setRenaming(false);
                        }
                      }}
                    />
                  </label>
                  <button type="submit" className="btn sm pri" disabled={busy || !nameVal.trim()}>
                    {t("ctx.renameSave")}
                  </button>
                </form>
              ) : (
                <div className="edit">
                  <h4>{name}</h4>
                  {amAdmin && (
                    <button
                      type="button"
                      className="ibtn sm"
                      aria-label={t("ctx.renameEdit")}
                      onClick={() => {
                        setNameVal(chat.name);
                        setRenaming(true);
                      }}
                    >
                      <Ic name="edit" className="s" />
                    </button>
                  )}
                </div>
              )}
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
                {amAdmin && (
                  <button type="button" className="btn sm" aria-expanded={adding} onClick={() => setAdding((v) => !v)}>
                    <Ic name="userplus" className="s" />
                    {t("ctx.add")}
                  </button>
                )}
              </h5>
              {amAdmin && adding && <AddList chat={chat} myUuid={myUuid} blocked={blocks.blockedSet} busy={busy} onAdd={(p) => void addMember(p)} />}
              {chat.members.map((m) => {
                const mName = memberName(chat, m.uuid);
                return (
                  <MemberRow
                    key={m.uuid}
                    uuid={m.uuid}
                    name={mName}
                    me={m.uuid === myUuid}
                    admin={m.role === "admin"}
                    menu={
                      amAdmin && m.uuid !== myUuid
                        ? { onWrite: () => onWrite(m.uuid, mName), onToggleAdmin: () => void toggleAdmin(m, mName), onRemove: () => removeMember(m.uuid, mName) }
                        : undefined
                    }
                    menuOpen={menuFor === m.uuid}
                    onToggleMenu={() => setMenuFor((cur) => (cur === m.uuid ? null : m.uuid))}
                    onCloseMenu={() => setMenuFor(null)}
                  />
                );
              })}
              {!amAdmin && <p className="note" style={{ marginTop: 6 }}>{t("ctx.adminOnly")}</p>}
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
                  if (mustNameAdminFirst(chat, myUuid)) {
                    onFlash(t("ctx.nameAdminFirst"));
                    return;
                  }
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
