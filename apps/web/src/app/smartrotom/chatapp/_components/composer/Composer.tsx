"use client";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";
import type { ChatVM } from "../../_types/view";
import { useTyping } from "../../_hooks/useTyping";
import { useChatSettings } from "../../_stores/useChatSettings";
import { buildText, type Outgoing } from "../../_utils/payloads";
import { Ic, Menu, MenuItem } from "../ui";
import { CapturaTray, EmojiTray, LugarTray, NotaTray, TrayPanel } from "./Trays";

type Tray = "emoji" | "captura" | "lugar" | "nota";

/** Unsent text per chat, kept for the session (module scope: it outlives a chat switch). */
const drafts = new Map<number, string>();

/**
 * The dock: textarea (1 to 5 rows), + menu (Captura, Lugar, Nota), the emoji/sticker tray, send.
 * Trays open inside the dock, above the field, and never push the controls around. Mount it with
 * `key={chat.id}` so the draft and the tray belong to one chat.
 */
export function Composer({
  chat,
  myUuid,
  username,
  onSend,
}: {
  chat: ChatVM;
  myUuid: string;
  username: string | null;
  onSend: (out: Outgoing) => void;
}) {
  const t = useTranslations("chatapp");
  const inGame = useIsMinecraft();
  const enterToSend = useChatSettings((s) => s.enterToSend);
  const [draft, setDraft] = useState(() => drafts.get(chat.id) ?? "");
  const [tray, setTray] = useState<Tray | null>(null);
  const [attach, setAttach] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const me = useMemo(() => (myUuid && username ? { uuid: myUuid, username } : null), [myUuid, username]);
  const typing = useTyping(chat.id, me);

  const change = (value: string) => {
    setDraft(value);
    if (value) drafts.set(chat.id, value);
    else drafts.delete(chat.id);
    if (value.trim()) typing.notifyInput();
  };

  const emit = (out: Outgoing) => {
    onSend(out);
    setTray(null);
  };

  const send = () => {
    const out = buildText(draft, t("composer.videoTitle"));
    if (!out) return;
    change("");
    typing.stop();
    emit(out);
    field.current?.focus();
  };

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape") {
      setTray(null);
      setAttach(false);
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
  const open = (k: Tray) => () => {
    setAttach(false);
    setTray(k);
  };

  return (
    <div className="dock" data-form={form ? "true" : "false"} onKeyDown={(e) => {
        if (e.key === "Escape" && tray) {
          e.stopPropagation();
          setTray(null);
        }
      }}
    >
      {tray && (
        <TrayPanel title={title} onClose={() => setTray(null)}>
          {tray === "emoji" && <EmojiTray onEmoji={(e) => change(draft + e)} onSticker={emit} />}
          {tray === "captura" && <CapturaTray onSend={emit} />}
          {tray === "lugar" && <LugarTray inGame={inGame} onSend={emit} />}
          {tray === "nota" && <NotaTray onSend={emit} />}
        </TrayPanel>
      )}
      <div className="dockin">
        <div className="cmp" style={{ position: "relative" }}>
          <button
            type="button"
            className="ibtn"
            aria-label={t("composer.attach")}
            title={t("composer.attach")}
            aria-expanded={attach}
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
