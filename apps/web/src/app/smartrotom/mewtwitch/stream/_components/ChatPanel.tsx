"use client"

import { useTranslations } from "next-intl"
import { useLinkedCreatorIds } from "../../_hooks/queries"
import { useTwitchChat } from "../../_hooks/useTwitchChat"
import { BoffBadge, Button, Caps } from "../../_components/ui"

/**
 * The live chat column (S-41): a 48 px header with the connection in words,
 * bottom-anchored messages (the newest line sits just above the pinned block),
 * a status box when it is reconnecting or closed, and the pinned read-only line
 * where the composer goes in phase 5. The messages survive every reconnect.
 */
export function ChatPanel({ channel, ended }: { channel: string; ended: boolean }) {
  const t = useTranslations("mewtwitch.chat")
  const { messages, state, reconnect } = useTwitchChat(channel, !ended)
  // Only a Twitch id the server linked to a player earns BOFF (D-42, D-45); no data, no badge.
  const linked = useLinkedCreatorIds().data
  const quiet = state.kind !== "open"
  const boff = (userId?: string) => !!userId && !!linked?.has(userId)

  return (
    <aside
      aria-label={t("label")}
      className="flex min-w-0 flex-col border-mtw-line bg-mtw-surface max-[767px]:min-h-[560px] max-[767px]:border-t min-[768px]:sticky min-[768px]:top-0 min-[768px]:h-mtw-chat min-[768px]:self-start min-[768px]:border-l mtw-short:min-[768px]:h-mtw-chat-short"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-mtw-line px-3">
        <h2 className="m-0 font-mtw text-mtw-label text-mtw-ink">{t("heading")}</h2>
        {ended ? (
          <span className="font-mtw text-mtw-label text-mtw-ink-3">{t("statusEnded")}</span>
        ) : state.kind === "open" ? (
          <Caps tone="ok" className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-mtw-ok" />
            {t("statusOpen")}
          </Caps>
        ) : state.kind === "connecting" ? (
          <span className="font-mtw text-mtw-label text-mtw-ink-3">{t("statusConnecting")}</span>
        ) : state.kind === "reconnecting" ? (
          <span className="font-mtw text-mtw-label text-mtw-warn-text">{t("statusReconnecting", { attempt: state.attempt })}</span>
        ) : (
          <span className="font-mtw text-mtw-label text-mtw-ink-2">{t("statusClosed")}</span>
        )}
      </div>

      <div className="mx-2 mt-5 flex min-h-0 flex-1 flex-col">
        <div role="log" aria-live="off" aria-label={t("messages")} className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto px-2 py-3">
          <div className="flex flex-col gap-[9px] text-mtw-meta">
            {messages.length === 0 && !ended && <p className="m-0 text-mtw-ink-3">{t("waiting")}</p>}
            {messages.map((m) =>
              m.system ? (
                <p key={m.id} className="m-0 break-words bg-mtw-raised px-2.5 py-1.5 text-mtw-notice">
                  {m.msg}
                </p>
              ) : (
                <p key={m.id} className={`m-0 break-words ${quiet ? "text-mtw-ink-3" : "text-mtw-chat"}`}>
                  {m.mod && (
                    <span className="mr-1.5 inline-block bg-mtw-mod px-[5px] py-px font-mtw-mono text-[11px] font-semibold text-mtw-mod-ink">
                      {t("mod")}
                    </span>
                  )}
                  {boff(m.userId) && <BoffBadge className="mr-1.5 align-middle" />}
                  <span
                    className={boff(m.userId) ? "font-semibold text-mtw-pick-soft" : "font-semibold"}
                    style={boff(m.userId) ? undefined : { color: m.color }}
                  >
                    {m.user}
                  </span>
                  : {m.msg}
                </p>
              ),
            )}
          </div>
        </div>
        {ended && (
          <p role="status" className="m-0 mt-2 bg-mtw-raised p-3 text-mtw-meta text-mtw-ink-2">
            {t("endedBody")}
          </p>
        )}
        {!ended && (state.kind === "reconnecting" || state.kind === "closed") && (
          <div
            role="status"
            className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 bg-mtw-warn-bg p-3 text-mtw-meta text-mtw-warn-text"
          >
            <span className="flex-[1_1_160px]">
              {state.kind === "reconnecting" ? t("reconnectingBody", { attempt: state.attempt }) : t("closedBody")}
            </span>
            <Button variant="outline" size="sm" onClick={reconnect}>
              {t("retry")}
            </Button>
          </div>
        )}
      </div>

      <div className="mx-2 mb-2 mt-5 shrink-0 border-t border-mtw-line px-1 pb-1 pt-3">
        <p className="m-0 text-mtw-meta text-mtw-ink-3">{t("readOnly")}</p>
      </div>
    </aside>
  )
}
