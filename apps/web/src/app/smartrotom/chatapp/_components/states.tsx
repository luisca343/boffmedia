"use client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { signIn } from "next-auth/react";
import { Ic, type IconName } from "./ui";

const SK_ROWS: Array<[string, string]> = [
  ["62%", "84%"],
  ["48%", "70%"],
  ["70%", "52%"],
  ["40%", "78%"],
  ["56%", "64%"],
  ["66%", "44%"],
  ["44%", "72%"],
];

/** The inbox while the chat list loads: search and chip placeholders, then shaped rows. */
export function InboxSkeleton() {
  const t = useTranslations("chatapp");
  return (
    <>
      <div className="ib-tools">
        <div className="sk" style={{ height: 40 }} />
        <div className="sk" style={{ height: 30, width: "70%" }} />
      </div>
      <div className="list" aria-busy="true" aria-label={t("states.loadingChats")}>
        {SK_ROWS.map(([a, b], i) => (
          <div key={i} className="row">
            <div className="sk" style={{ width: 44, height: 44 }} />
            <div className="mid">
              <div className="sk" style={{ height: 13, width: a }} />
              <div className="sk" style={{ height: 11, width: b }} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}

/** The conversation pane while the list loads. */
export function ConvSkeleton() {
  const t = useTranslations("chatapp");
  return (
    <>
      <div className="cv-top">
        <div className="sk" style={{ width: 36, height: 36 }} />
        <div style={{ flex: 1 }}>
          <div className="sk" style={{ height: 14, width: 180 }} />
        </div>
      </div>
      <div className="msgs" aria-busy="true" aria-label={t("states.loadingChat")}>
        <div className="col" style={{ gap: 10 }}>
          <div className="sk" style={{ height: 38, width: "46%", borderRadius: 15 }} />
          <div className="sk" style={{ height: 38, width: "30%", borderRadius: 15 }} />
          <div className="sk" style={{ height: 38, width: "38%", borderRadius: 15, alignSelf: "flex-end" }} />
          <div className="sk" style={{ height: 120, width: 320, maxWidth: "70%", borderRadius: 14 }} />
          <div className="sk" style={{ height: 38, width: "26%", borderRadius: 15, alignSelf: "flex-end" }} />
        </div>
      </div>
    </>
  );
}

function Board({ icon, title, body, children }: { icon: IconName; title: string; body: string; children?: ReactNode }) {
  return (
    <div className="center">
      <div className="empty">
        <span className="glyph">
          <Ic name={icon} />
        </span>
        <h3>{title}</h3>
        <p>{body}</p>
        {children}
      </div>
    </div>
  );
}

/** «Sin conexión con SmartRotom» + Reintentar. */
export function ErrorBoard({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("chatapp");
  return (
    <Board icon="wifioff" title={t("error.title")} body={t("error.body")}>
      <button type="button" className="btn pri" onClick={onRetry}>
        <Ic name="refresh" className="s" />
        {t("common.retry")}
      </button>
    </Board>
  );
}

/** «Entra con tu cuenta». */
export function NoSessionBoard() {
  const t = useTranslations("chatapp");
  return (
    <Board icon="user" title={t("states.noSessionTitle")} body={t("states.noSessionBody")}>
      <button type="button" className="btn pri" onClick={() => void signIn("boffmedia", { callbackUrl: window.location.href })}>
        {t("states.signIn")}
      </button>
    </Board>
  );
}

/** «Tus conversaciones»: nothing open. */
export function NoChatBoard({ onPeople }: { onPeople: () => void }) {
  const t = useTranslations("chatapp");
  return (
    <Board icon="message" title={t("empty.noConversation")} body={t("states.noChatBody")}>
      <button type="button" className="btn" onClick={onPeople}>
        <Ic name="users" className="s" />
        {t("states.seePlaying")}
      </button>
    </Board>
  );
}

/** The `?chat=` id is not one of my chats. */
export function NotFoundBoard({ onPeople }: { onPeople: () => void }) {
  const t = useTranslations("chatapp");
  return (
    <Board icon="message" title={t("states.notFoundTitle")} body={t("states.notFoundBody")}>
      <button type="button" className="btn" onClick={onPeople}>
        <Ic name="users" className="s" />
        {t("states.seePlaying")}
      </button>
    </Board>
  );
}
