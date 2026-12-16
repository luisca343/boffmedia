"use client";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { intlLocale } from "@boffmedia/ui/locale";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";
import type { RotomMessage } from "@boffmedia/shared";
import { CHAT_TYPE, type ChatVM, type MsgVM } from "../../_types/view";
import { useTyping } from "../../_hooks/useTyping";
import { useChatSettings } from "../../_stores/useChatSettings";
import { memberName } from "../../_utils/chat";
import { buildText, type Outgoing } from "../../_utils/payloads";
import { quoteText } from "../../_utils/quote";
import { Ic, Menu, MenuItem } from "../ui";
import { CapturaTray, EmojiTray, LugarTray, MoneyTray, NotaTray, PokemonTray, QuedadaTray, TrayPanel } from "./Trays";

type Tray = "emoji" | "captura" | "lugar" | "nota" | "quedada" | "poke" | "dinero";

/** Unsent text per chat, kept for the session (module scope: it outlives a chat switch). */
const drafts = new Map<number, string>();

/**
 * The dock: textarea (1 to 5 rows), + menu (Captura, Lugar, Nota), the emoji/sticker tray, send.
 * Trays open inside the dock, above the field, and never push the controls around. Mount it with
 * `key={chat.id}` so the draft and the tray belong to one chat. «Responder» and «Editar» put a bar
 * above the field (Escape or × cancels); editing fills the field with the message and Enter saves it.
 */
export function Composer({
  chat,
  myUuid,
  username,
  onSend,
  reply,
  onCancelReply,
  editing,
  onCancelEdit,
  onEdit,
  onMoneySent,
}: {
  chat: ChatVM;
  myUuid: string;
  username: string | null;
  onSend: (out: Outgoing, reply?: MsgVM | null) => void;
  reply: MsgVM | null;
  onCancelReply: () => void;
  editing: MsgVM | null;
  onCancelEdit: () => void;
  onEdit: (row: MsgVM, content: string) => void;
  /** The server stored a money card: put it in the thread. */
  onMoneySent: (row: RotomMessage) => void;
}) {
  const t = useTranslations("chatapp");
  const locale = useLocale();
  const inGame = useIsMinecraft();
  const enterToSend = useChatSettings((s) => s.enterToSend);
  const [draft, setDraft] = useState(() => drafts.get(chat.id) ?? "");
  const [tray, setTray] = useState<Tray | null>(null);
  const [attach, setAttach] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const me = useMemo(() => (myUuid && username ? { uuid: myUuid, username } : null), [myUuid, username]);
  const typing = useTyping(chat.id, me);

  const draftNow = useRef(draft);
  draftNow.current = draft;
  /** The unsent draft while an edit borrows the field. */
  const stash = useRef("");

  const change = (value: string) => {
    setDraft(value);
    if (!editing) {
      if (value) drafts.set(chat.id, value);
      else drafts.delete(chat.id);
    }
    if (value.trim()) typing.notifyInput();
  };

  // «Editar»: the field takes the message; «Responder»: focus the field.
  const editingId = editing?.id ?? null;
  useEffect(() => {
    if (!editing) return;
    stash.current = draftNow.current;
    setTray(null);
    setAttach(false);
    setDraft(editing.content);
    field.current?.focus();
  }, [editingId]);
  const replyId = reply?.id ?? null;
  useEffect(() => {
    if (reply) field.current?.focus();
  }, [replyId]);

  const cancelEdit = () => {
    setDraft(stash.current);
    onCancelEdit();
    field.current?.focus();
  };

  const emit = (out: Outgoing) => {
    onSend(out, reply);
    if (reply) onCancelReply();
    setTray(null);
  };

  const send = () => {
    if (editing) {
      const text = draft.trim();
      if (!text) return;
      onEdit(editing, text);
      cancelEdit();
      return;
    }
    const out = buildText(draft, t("composer.videoTitle"));
    if (!out) return;
    change("");
    typing.stop();
    emit(out);
    field.current?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      if (tray || attach) {
        setTray(null);
        setAttach(false);
        e.stopPropagation();
      }
      return;
    }
    if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
    if ((enterToSend && !e.shiftKey) || (!enterToSend && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      send();
    }
  };

  const rows = Math.min(5, Math.max(1, draft.split("\n").length + (draft.length > 90 ? 1 : 0)));
  const form = tray !== null && tray !== "emoji";
  const title = tray ? t(`tray.title.${tray}`) : "";
  /** A plan needs someone else to answer it: not in Mensajes guardados, not in the read-only Megafonía. */
  const meetBlocked = chat.type === CHAT_TYPE.SAVED || chat.type === CHAT_TYPE.PUBLIC;
  /** Money goes between two players: direct chats only (the blocked pair never reaches the dock). */
  const peer = chat.type === CHAT_TYPE.DIRECT ? chat.members.find((m) => m.uuid !== myUuid) : undefined;
  const open = (k: Tray) => () => {
    setAttach(false);
    setTray(k);
  };

  return (
    <div className="dock" data-form={form ? "true" : "false"} onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        if (tray) {
          e.stopPropagation();
          setTray(null);
        } else if (editing) {
          e.stopPropagation();
          cancelEdit();
        } else if (reply) {
          e.stopPropagation();
          onCancelReply();
        }
      }}
    >
      {tray && (
        <TrayPanel title={title} onClose={() => setTray(null)}>
          {tray === "emoji" && <EmojiTray onEmoji={(e) => change(draft + e)} onSticker={emit} />}
          {tray === "captura" && <CapturaTray onSend={emit} />}
          {tray === "lugar" && <LugarTray inGame={inGame} onSend={emit} />}
          {tray === "nota" && <NotaTray onSend={emit} />}
          {tray === "quedada" && <QuedadaTray inGame={inGame} onSend={emit} />}
          {tray === "poke" && <PokemonTray myUuid={myUuid} onSend={emit} />}
          {tray === "dinero" && peer && (
            <MoneyTray
              chatId={chat.id}
              myUuid={myUuid}
              peerName={memberName(chat, peer.uuid)}
              onSent={(row) => {
                onMoneySent(row);
                setTray(null);
              }}
            />
          )}
        </TrayPanel>
      )}
      <div className="dockin">
        {(editing || reply) && (
          <div className="ctxbar">
            <Ic name={editing ? "edit" : "reply"} className="s" />
            <span className="tx">
              <b>{editing ? t("composer.editing") : t("composer.replyingTo", { name: reply!.uuid === myUuid ? t("composer.you") : memberName(chat, reply!.uuid) })}</b>
              <span>{editing ? editing.content : quoteText({ type: reply!.type, excerpt: reply!.content }, t, intlLocale(locale))}</span>
            </span>
            <button type="button" className="ibtn sm" aria-label={t("composer.cancelContext")} onClick={editing ? cancelEdit : onCancelReply}>
              <Ic name="x" className="s" />
            </button>
          </div>
        )}
        <div className="cmp" style={{ position: "relative" }}>
          <button
            type="button"
            className="ibtn"
            aria-label={t("composer.attach")}
            title={t("composer.attach")}
            aria-expanded={attach}
            disabled={!!editing}
            onClick={() => {
              setTray(null);
              setAttach((v) => !v);
            }}
          >
            <Ic name="plus" />
          </button>
          {attach && (
            <Menu onClose={() => setAttach(false)} label={t("composer.attach")}>
              <MenuItem big icon="image" sub={t("composer.attachment.captureSub")} onClick={open("captura")}>
                {t("composer.attachment.capture")}
              </MenuItem>
              <MenuItem big icon="mappin" sub={t("composer.attachment.placeSub")} onClick={open("lugar")}>
                {t("composer.attachment.place")}
              </MenuItem>
              <MenuItem big icon="note" sub={t("composer.attachment.noteSub")} onClick={open("nota")}>
                {t("composer.attachment.note")}
              </MenuItem>
              <MenuItem
                big
                icon="calendar"
                disabled={meetBlocked}
                sub={meetBlocked ? t("composer.attachment.meetBlocked") : t("composer.attachment.meetSub")}
                onClick={open("quedada")}
              >
                {t("composer.attachment.meet")}
              </MenuItem>
              <MenuItem big icon="pokeball" sub={t("composer.attachment.pokeSub")} onClick={open("poke")}>
                {t("composer.attachment.poke")}
              </MenuItem>
              <MenuItem
                big
                icon="coin"
                disabled={!peer}
                sub={peer ? t("composer.attachment.moneySub") : t("composer.attachment.moneyBlocked")}
                onClick={open("dinero")}
              >
                {t("composer.attachment.money")}
              </MenuItem>
            </Menu>
          )}
          <div className="box">
            <textarea
              ref={field}
              rows={rows}
              placeholder={t("composer.placeholder")}
              aria-label={t("composer.message")}
              value={draft}
              onChange={(e) => change(e.target.value)}
              onKeyDown={onKey}
            />
            <button
              type="button"
              className="ibtn sm"
              style={{ marginBottom: 4 }}
              aria-label={t("composer.emoji")}
              title={t("composer.emoji")}
              aria-pressed={tray === "emoji"}
              onClick={() => {
                setAttach(false);
                setTray(tray === "emoji" ? null : "emoji");
              }}
            >
              <Ic name="smile" />
            </button>
          </div>
          <button type="button" className="sendb" aria-label={t("composer.send")} title={t("composer.send")} disabled={!draft.trim()} onClick={send}>
            <Ic name="send" />
          </button>
        </div>
        <p className="hint">{enterToSend ? t("composer.hintEnter") : t("composer.hintCtrl")}</p>
      </div>
    </div>
  );
}

/**
 * Megafonía is read-only: this strip takes the dock's place. The one action toggles the chat's alerts
 * (the same mute the list and the menus use); its width and the strip's height do not change with the state.
 */
export function ReadOnlyStrip({ chat, onToggleMute }: { chat: ChatVM; onToggleMute: () => void }) {
  const t = useTranslations("chatapp");
  return (
    <div className="dock">
      <div className="dockin">
        <div className="ro mega">
          <Ic name="megaphone" />
          <span>{t("composer.readOnlyMegafonia")}</span>
          <button type="button" className="btn sm" aria-pressed={!!chat.muted} onClick={onToggleMute}>
            <Ic name={chat.muted ? "bell" : "belloff"} className="s" />
            {chat.muted ? t("row.unmute") : t("row.mute")}
          </button>
        </div>
      </div>
    </div>
  );
}
