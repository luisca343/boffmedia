"use client";
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle } from "@boffmedia/ui";
import { SmartRotomButton } from "@/components/smartrotom/ui";
import { Mensaje } from "../types";
import MessageBubble, { FicusAvatar, TypingRow } from "./MessageBubble";
import SuggestionChips from "./SuggestionChips";

interface ChatMessagesProps {
  messages: Mensaje[];
  isTyping: boolean;
  historyError?: boolean;
  onRetryHistory?: () => void;
  onRetryMessage?: (id: string) => void;
  onSuggestion?: (text: string) => void;
  canSend?: boolean;
}

export default function ChatMessages({
  messages,
  isTyping,
  historyError,
  onRetryHistory,
  onRetryMessage,
  onSuggestion,
  canSend = true,
}: ChatMessagesProps) {
  const t = useTranslations("smartrotom.ficus");
  const endRef = useRef<HTMLDivElement>(null);
  const lastCount = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Streaming re-renders every few ms; only a new message earns a smooth scroll.
    const grew = messages.length !== lastCount.current;
    lastCount.current = messages.length;
    endRef.current?.scrollIntoView({ behavior: grew && !reduce ? "smooth" : "auto" });
  }, [messages, isTyping]);

  const last = messages[messages.length - 1];
  const waitingForBot = isTyping && last?.sender === "user";
  // Until the player asks something, the panel is a welcome screen, not a one-line chat.
  const welcome = !isTyping && !messages.some((m) => m.sender === "user") && messages.length <= 1;
  const greeting = messages[0]?.parts.find((p) => p.type === "text")?.content as string | undefined;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto px-5 py-6">
      <div className="mx-auto flex min-h-full max-w-3xl flex-col gap-7">
        {historyError && (
          <div role="alert" className="flex items-center gap-2 border border-sr-line bg-sr-panel px-3 py-2 text-xs text-sr-txt-muted">
            <AlertTriangle className="h-4 w-4 shrink-0 text-sr-warn" aria-hidden />
            <span className="flex-1">{t("historyError")}</span>
            <SmartRotomButton type="button" variant="ghost" size="sm" onClick={onRetryHistory}>
              {t("retry")}
            </SmartRotomButton>
          </div>
        )}
        {welcome ? (
          <Welcome greeting={greeting}>
            {onSuggestion && <SuggestionChips onPick={onSuggestion} disabled={!canSend} />}
          </Welcome>
        ) : (
          messages.map((message, index) => (
            <MessageBubble
              key={message.id ?? index}
              message={message}
              isTyping={isTyping && index === messages.length - 1 && message.sender === "bot"}
              onRetry={message.id && onRetryMessage ? () => onRetryMessage(message.id!) : undefined}
              retryDisabled={!canSend}
            />
          ))
        )}
        {waitingForBot && <TypingRow />}
        <div ref={endRef} />
      </div>
    </div>
  );
}

function Welcome({ greeting, children }: { greeting?: string; children: React.ReactNode }) {
  const t = useTranslations("smartrotom.ficus");
  return (
    <div className="my-auto flex flex-col items-start gap-6 py-6">
      <div className="flex items-center gap-4">
        <FicusAvatar size="lg" />
        <div>
          <h3 className="font-display text-3xl font-bold leading-none text-sr-txt">{t("name")}</h3>
          <p className="mt-1.5 text-sm text-sr-txt-muted">{t("subtitle")}</p>
        </div>
      </div>
      {greeting && <p className="max-w-md text-base leading-relaxed text-sr-txt">{greeting.trim()}</p>}
      {children}
    </div>
  );
}
