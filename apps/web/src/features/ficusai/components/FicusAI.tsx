"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import ChatMessages from "./ChatMessages";
import ChatInput from "./ChatInput";
import { FicusAvatar } from "./MessageBubble";
import PokedexCatalog from "../i18n/PokedexCatalog";
import { useFicusChat } from "../hooks/useFicusChat";
import type { Mensaje } from "../types";

export interface FicusChatViewProps {
  messages: Mensaje[];
  isTyping: boolean;
  historyError: boolean;
  canSend: boolean;
  onSend: (text: string) => void | Promise<void>;
  onRetryMessage: (id: string) => void;
  onRetryHistory: () => void;
}

/** Presentational: the whole assistant panel for a given conversation state. */
export function FicusChatView({ messages, isTyping, historyError, canSend, onSend, onRetryMessage, onRetryHistory }: FicusChatViewProps) {
  const t = useTranslations("smartrotom.ficus");
  const [inputText, setInputText] = useState("");

  const handleSendMessage = async () => {
    if (!inputText.trim() || !canSend) return;
    const messageToSend = inputText;
    setInputText("");
    await onSend(messageToSend);
  };

  return (
    <div className="flex h-full w-full flex-col bg-sr-bg text-sr-txt">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-sr-line bg-sr-panel pl-5 pr-14">
        <FicusAvatar />
        <div className="min-w-0 leading-none">
          <h2 className="font-display text-lg font-bold leading-none">{t("name")}</h2>
          <p className="mt-1 truncate text-xs text-sr-txt-muted">{t("subtitle")}</p>
        </div>
      </header>
      <PokedexCatalog>
        <ChatMessages
          messages={messages}
          isTyping={isTyping}
          historyError={historyError}
          onRetryHistory={onRetryHistory}
          onRetryMessage={onRetryMessage}
          onSuggestion={onSend}
          canSend={canSend}
        />
        <ChatInput value={inputText} onChange={setInputText} onSend={handleSendMessage} disabled={!canSend} />
      </PokedexCatalog>
    </div>
  );
}

export default function FicusAI() {
  const { messages, isTyping, sendMessage, retryMessage, retryHistory, historyError, canSend } = useFicusChat();
  return (
    <FicusChatView
      messages={messages}
      isTyping={isTyping}
      historyError={historyError}
      canSend={canSend}
      onSend={sendMessage}
      onRetryMessage={retryMessage}
      onRetryHistory={retryHistory}
    />
  );
}
