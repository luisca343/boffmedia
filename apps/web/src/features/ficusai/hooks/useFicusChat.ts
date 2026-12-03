
"use client";
function mapDtoToMensaje(dto: any): Mensaje {
  return {
    sender: dto.sender,
    parts: Array.isArray(dto.parts)
      ? dto.parts.map((part: any) => {
          // If part is an array, convert to {type, content}
          if (Array.isArray(part)) {
            return { type: part[0], content: part[1] };
          }
          // If already an object, return as is
          return part;
        })
      : [],
  };
}
import { useState, useEffect, useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { FicusAIService } from "@/services/api/smartrotom/ficusAiService";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { Mensaje } from "../types";

export function useFicusChat() {
  const uuid = useRotomUuid();
  const t = useTranslations("smartrotom.ficus");
  const nextId = useRef(0);
  const newId = () => `local-${++nextId.current}`;

  const [messages, setMessages] = useState<Mensaje[]>([
    {
      sender: "bot",
      parts: [
        {
          type: "text",
          content: t("greeting"),
        },
      ],
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const [historyError, setHistoryError] = useState(false);

  // Load existing messages
  const loadHistory = useCallback(async () => {
    if (!uuid) return;
    try {
      setIsLoading(true);
      setHistoryError(false);
      const response = await FicusAIService.getRecentMessages(uuid, 20);
      let dtos = response.data || [];
      let msgs = Array.isArray(dtos) ? dtos.map(mapDtoToMensaje) : [];
      if (!msgs || msgs.length === 0) {
        const firstMessage = await FicusAIService.initializeChat(uuid);
        msgs = firstMessage.data ? [mapDtoToMensaje(firstMessage.data)] : [];
      }
      // Keep anything sent from this session (they carry a local id) after the history.
      setMessages(prev => [...msgs, ...prev.filter(m => m.id)]);
    } catch (error) {
      console.error("Error fetching messages:", error);
      setHistoryError(true);
    } finally {
      setIsLoading(false);
    }
  }, [uuid]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const sendMessage = async (text: string) => {
    if (!text.trim() || isTyping || !uuid) return;

    const userId = newId();
    const userMessage: Mensaje = {
      id: userId,
      sender: "user",
      parts: [{ type: "text", content: text }],
    };

    // Add user message immediately
    setMessages(prev => [...prev, userMessage]);
    setIsTyping(true);

    try {
      const response = await FicusAIService.sendTextMessage(uuid, text);
      const botMessage = response.data ? mapDtoToMensaje(response.data) : undefined;
      
      // Create animated message
      const animatedMessage: Mensaje = { id: newId(), sender: "bot", parts: [] };
      setMessages(prev => [...prev, animatedMessage]);

      // Process each part with animation
      if (botMessage) {
        for (let i = 0; i < botMessage.parts.length; i++) {
          const part = botMessage.parts[i];
          if (part.type === "text") {
            // Animate text typing
            animatedMessage.parts[i] = { type: "text", content: "" };
            const textContent = part.content as string;
            for (let j = 0; j < textContent.length; j++) {
              await new Promise(resolve => setTimeout(resolve, 20));
              animatedMessage.parts[i].content += textContent[j];
              setMessages(prev => [...prev.slice(0, -1), { ...animatedMessage }]);
            }
          } else {
            // Add non-text parts immediately
            animatedMessage.parts[i] = part;
            setMessages(prev => [...prev.slice(0, -1), { ...animatedMessage }]);
          }
        }
      }
    } catch (error) {
      console.error("Error sending message:", error);
      // Keep the user's message, flagged so the UI can offer a retry.
      setMessages(prev => prev.map(m => (m.id === userId ? { ...m, status: "failed" as const } : m)));
    } finally {
      setIsTyping(false);
    }
  };

  const retryMessage = (id: string) => {
    const failed = messages.find(m => m.id === id && m.status === "failed");
    const part = failed?.parts[0];
    if (!failed || part?.type !== "text" || isTyping) return;
    setMessages(prev => prev.filter(m => m.id !== id));
    void sendMessage(part.content as string);
  };

  return {
    messages,
    historyError,
    retryHistory: loadHistory,
    retryMessage,
    isTyping,
    isLoading,
    sendMessage,
    canSend: !isTyping && !isLoading && !!uuid,
  };
}
