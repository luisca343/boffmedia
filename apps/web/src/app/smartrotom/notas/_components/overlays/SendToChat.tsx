"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import type { Chat, NoteHolder } from "@boffmedia/shared";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { useRotomRequest, useRotomRequestGated } from "@/hooks/useRotomRequest";
import { DocumentsService } from "@/services/api/smartrotom/documentsService";
import { ChatAppService } from "@/services/api/smartrotom/chatAppService";
import { useSendMessage } from "../../../chatapp/_hooks/useSendMessage";
import { CHAT_TYPE } from "../../../chatapp/_types/view";
import type { NoteVM } from "../../_types";
import { Button, Icon, IconButton, MODAL_PANEL, Overlay, toast } from "../ui";

// «Enviar a un chat» (RF-73): pick one of the player's conversations and post the note as a card
// (title + link; the body never leaves Notas). The card is opened by whoever holds the note. When a
// member of the chat does not hold it, they would get «Sin acceso», so the owner is offered the
// share dialog first; anyone can still send anyway. The public chat is not offered: it has no
// member list to share with.

export function SendToChat({
  note,
  offline,
  shareTick,
  onShare,
  onClose,
}: {
  note: NoteVM;
  offline: boolean;
  /** Bumped when the share dialog closes: who holds the note is read again. */
  shareTick: number;
  onShare: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const me = useRotomUuid();
  const { data: session } = useSession();
  const owner = note.role === "owner";
  const title = note.title || t("list.untitled");

  const chatsReq = useRotomRequestGated<Chat[]>(
    !!me,
    ChatAppService.getChats,
    me ?? "",
  );
  const [chatId, setChatId] = useState<number | null>(null);
  const send = useSendMessage(chatId ?? 0, session, () => undefined);
  // Re-keyed by the tick so the list is fetched again after sharing.
  const holdersReq = useRotomRequest<NoteHolder[]>(
    DocumentsService.getHolders,
    note.id,
    shareTick,
  );

  const chats = (chatsReq.data ?? []).filter(
    (c) => c.type !== CHAT_TYPE.PUBLIC,
  );
  const chat = chats.find((c) => c.id === chatId) ?? null;
  const holderIds = new Set((holdersReq.data ?? []).map((h) => h.uuid));
  const missing =
    chat && holdersReq.data
      ? chat.members
          .filter((m) => m.uuid !== me && !holderIds.has(m.uuid))
          .map((m) => m.username || m.uuid.slice(0, 8))
      : [];

  const doSend = async () => {
    if (!chat || send.isSending) return;
    // The server answers first: «enviada» and closing only follow a success.
    const ok = await send.sendDocument({ id: String(note.id), title, content: "" });
    if (ok === undefined) return;
    if (!ok) {
      toast(t("sendChat.failed", { chat: chat.name }), "error");
      return;
    }
    toast(t("sendChat.sent", { chat: chat.name }), "info");
    onClose();
  };

  const label = t("sendChat.title");
  return (
    <Overlay onClose={onClose} label={label} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[520px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <div className="min-w-0 flex-1">
            <h2 className="m-0 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
              {label}
            </h2>
            <p className="m-0 truncate text-[12.5px] text-nt-ink3">{title}</p>
          </div>
          <IconButton onClick={onClose} aria-label={t("common.close")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="nt-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {chatsReq.isLoading ? (
            <p className="m-0 px-2.5 text-nt-ink3">{t("common.loading")}</p>
          ) : chats.length === 0 ? (
            <p className="m-0 px-2.5 text-nt-ink3">
              {chatsReq.error ? t("sendChat.error") : t("sendChat.empty")}
            </p>
          ) : (
            <div role="radiogroup" aria-label={label} className="flex flex-col">
              {chats.map((c) => {
                const checked = c.id === chatId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => setChatId(c.id)}
                    className={`flex min-h-10 w-full items-center gap-2.5 rounded-[9px] px-2.5 py-2 text-left hover:bg-nt-hover-strong m-phone:min-h-11 ${
                      checked
                        ? "bg-nt-pen-soft shadow-[inset_0_0_0_2px_rgb(var(--nt-pen))]"
                        : ""
                    }`}
                  >
                    <Icon
                      name={c.type === CHAT_TYPE.GROUP ? "users" : "share"}
                      size={16}
                    />
                    <span className="min-w-0 flex-1 truncate font-semibold">
                      {c.name}
                    </span>
                    {c.type === CHAT_TYPE.SAVED && (
                      <span className="flex-none text-[12.5px] text-nt-ink3">
                        {t("sendChat.saved")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
          {chat && missing.length > 0 && (
            <div
              role="status"
              className="mx-2.5 mb-0 mt-3 flex items-start gap-2 rounded-[9px] bg-nt-pen-soft px-3 py-2.5 text-[13px]"
            >
              <Icon name="alert" size={16} className="mt-0.5 flex-none" />
              <p className="m-0">
                {owner
                  ? t("sendChat.noAccessOwner", { names: missing.join(", ") })
                  : t("sendChat.noAccessOther", { names: missing.join(", ") })}
              </p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="neutral" onClick={onClose}>
            {t("common.cancel")}
          </Button>
          {chat && missing.length > 0 && owner && (
            <Button variant="neutral" onClick={onShare} disabled={offline}>
              {t("sendChat.shareFirst")}
            </Button>
          )}
          <Button
            variant="accent"
            disabled={!chat || offline || holdersReq.isLoading}
            loading={send.isSending}
            onClick={() => void doSend()}
          >
            {missing.length > 0 ? t("sendChat.sendAnyway") : t("sendChat.send")}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
