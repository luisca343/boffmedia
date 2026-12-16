"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ApiErrorCode } from "@boffmedia/shared/error-codes";
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { CHAT_TYPE, type ChatVM } from "../../_types/view";
import { useBlocks } from "../../_hooks/useBlocks";
import { usePeople, type Person } from "../../_hooks/usePeople";
import { withoutBlocked } from "../../_utils/blocks";
import { Ic, PlayerAv } from "../ui";

type CreateEnvelope = { success?: boolean; code?: string; userMessage?: string; data?: { chatId?: number; id?: number }; chatId?: number };

/**
 * Opens the direct chat that exists with a player, or creates it (the server dedupes), and creates
 * groups. The list is refetched before `onOpenChat` so the URL never points at a chat the list lacks.
 */
export function useChatCreator(
  myUuid: string,
  chats: ChatVM[],
  refetchChats: () => Promise<unknown>,
  onOpenChat: (chatId: number) => void,
  notify: (text: string) => void,
) {
  const t = useTranslations("chatapp");
  const create = useGuardedSubmit(
    async (users: Person[], name: string, onDone?: () => void) => {
      const res = (await ChatAppService.createChat({ player: myUuid, users: users.map((u) => u.uuid), name })) as CreateEnvelope;
      const id = res.success ? (res.data?.chatId ?? res.data?.id ?? res.chatId) : undefined;
      if (id == null) {
        notify(res.code === ApiErrorCode.CHAT_BLOCKED ? t("toast.blockedSend") : (res.userMessage ?? t("people.createFailed")));
        return;
      }
      await refetchChats();
      onDone?.();
      onOpenChat(id);
    },
    { onError: () => notify(t("people.createFailed")) },
  );

  const openDirect = (p: Pick<Person, "uuid" | "username">) => {
    const existing = chats.find((c) => c.type === CHAT_TYPE.DIRECT && c.members.some((m) => m.uuid === p.uuid));
    if (existing) onOpenChat(existing.id);
    else void create.submit([p as Person], p.username);
  };

  return { openDirect, createGroup: create.submit, pending: create.isPending };
}

/**
 * Gente: every player grouped Jugando ahora / En línea / Desconectados. Picking someone opens the
 * direct chat that exists or creates it (the server dedupes); «Nuevo grupo» needs a name and at least
 * two others, with the reason under the disabled button.
 */
export function People({
  myUuid,
  chats,
  onOpenChat,
  refetchChats,
  onFlash,
}: {
  myUuid: string;
  chats: ChatVM[];
  /** Switches to Chats and opens the chat. */
  onOpenChat: (chatId: number) => void;
  refetchChats: () => Promise<unknown>;
  onFlash: (text: string) => void;
}) {
  const t = useTranslations("chatapp");
  const [pq, setPq] = useState("");
  const [grouping, setGrouping] = useState(false);
  const [picked, setPicked] = useState<Person[]>([]);
  const [gName, setGName] = useState("");
  const { groups: everyone, isLoading } = usePeople(myUuid, pq);
  const { blockedSet } = useBlocks();
  const groups = useMemo(() => withoutBlocked(everyone, blockedSet), [everyone, blockedSet]);
  const total = groups.reduce((n, g) => n + g.count, 0);

  const { openDirect, createGroup, pending } = useChatCreator(myUuid, chats, refetchChats, onOpenChat, onFlash);
  const openDm = (p: Person) => openDirect(p);

  const toggle = (p: Person) => setPicked((s) => (s.some((x) => x.uuid === p.uuid) ? s.filter((x) => x.uuid !== p.uuid) : [...s, p]));
  const canCreate = picked.length >= 2 && gName.trim().length > 0;
  const reason = picked.length < 2 ? t("people.groupNeedsPeople") : t("people.groupNeedsName");

  return (
    <>
      <div className="ib-tools">
        <label className="field">
          <Ic name="search" className="s" />
          <span className="sr">{t("people.search")}</span>
          <input type="search" placeholder={t("people.search")} value={pq} onChange={(e) => setPq(e.target.value)} />
        </label>
        {!grouping && (
          <button
            type="button"
            className="btn sm"
            style={{ alignSelf: "flex-start" }}
            onClick={() => {
              setGrouping(true);
              setPicked([]);
              setGName("");
            }}
          >
            <Ic name="users" className="s" />
            {t("people.newGroup")}
          </button>
        )}
      </div>
      {grouping && (
        <div className="newg">
          <label>
            <span className="lbl">{t("people.groupName")}</span>
            <span className="field">
              <input type="text" placeholder={t("people.groupNamePlaceholder")} value={gName} onChange={(e) => setGName(e.target.value)} />
            </span>
          </label>
          <div className="picked">
            {picked.map((p) => (
              <span key={p.uuid} className="tag">
                {p.username}
                <button type="button" aria-label={t("people.remove", { name: p.username })} onClick={() => toggle(p)}>
                  <Ic name="x" className="xs" />
                </button>
              </span>
            ))}
            {picked.length === 0 && <span className="note">{t("people.pickHint")}</span>}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" className="btn sm" onClick={() => setGrouping(false)}>
              {t("common.cancel")}
            </button>
            <button
              type="button"
              className="btn sm pri"
              disabled={!canCreate || pending}
              onClick={() =>
                void createGroup(picked, gName.trim(), () => {
                  setGrouping(false);
                  setPicked([]);
                  setGName("");
                })
              }
            >
              {t("people.createGroup")}
            </button>
          </div>
          {!canCreate && (
            <p className="reason" style={{ margin: 0 }}>
              {reason}
            </p>
          )}
        </div>
      )}
      <div className="list scroll">
        {isLoading && total === 0 && <div className="sk" style={{ height: 52, margin: "8px 10px" }} aria-busy="true" />}
        {groups.map((g) => (
          <div key={g.id}>
            <div className="sec">
              {t(`people.group.${g.id}`)}
              <span className="n">{g.count}</span>
            </div>
            {g.people.map((p) => {
              const on = picked.some((x) => x.uuid === p.uuid);
              return (
                <button
                  key={p.uuid}
                  type="button"
                  className="prow"
                  aria-pressed={grouping ? on : undefined}
                  onClick={() => (grouping ? toggle(p) : openDm(p))}
                >
                  <PlayerAv uuid={p.uuid} size="s36" />
                  <span className="nm">{p.username}</span>
                  {grouping && (
                    <span className="box">
                      <Ic name="check" className="xs" />
                    </span>
                  )}
                  {!grouping && (
                    <span className="go">
                      <Ic name="message" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
        {!isLoading && total === 0 && (
          <div className="empty">
            <span className="glyph">
              <Ic name="users" />
            </span>
            <h3>{t("people.noneTitle")}</h3>
            <p>{t("people.noneBody")}</p>
          </div>
        )}
      </div>
    </>
  );
}
