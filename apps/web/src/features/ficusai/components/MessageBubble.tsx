"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, Markdown, Rotom, User } from "@boffmedia/ui";
import { useRotomUuid } from "@/components/smartrotom/behavior/useRotomUuid";
import { Mensaje, MessagePart } from "../types";
import BiomeListCard from "./BiomeListCard";
import CompletePokemonCard from "./CompletePokemonCard";
import { cn } from "@/lib/utils";

/*
 * The conversation reads as a transcript, not a chat: the player's short questions are
 * headlines (right, display type, an orange edge), Profesor Ficus's answers are the body
 * (left, no bubble) so the Pokémon cards get the full column instead of sitting in a box
 * inside a box.
 */

/** Profesor Ficus's mark: the Rotom glyph on a slanted tile — the one cut in the transcript. */
export function FicusAvatar({ size = "md" }: { size?: "md" | "lg" }) {
  return (
    <div
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center border border-sr-accent-line bg-sr-accent-soft cut cut-edge-slant [--cut-line:var(--sr-accent-line)]",
        size === "lg" ? "h-16 w-16 [--cut:12px]" : "h-8 w-8 [--cut:6px]",
      )}
    >
      <Rotom className={cn("text-sr-accent", size === "lg" ? "h-9 w-9" : "h-[18px] w-[18px]")} aria-hidden />
    </div>
  );
}

/** The player's Minecraft head. Square, never cut: a pixel face must stay whole. */
function PlayerAvatar() {
  const uuid = useRotomUuid();
  const [failed, setFailed] = useState(false);
  return (
    <div aria-hidden className="grid h-8 w-8 shrink-0 place-items-center border border-sr-line-2 bg-sr-bg p-[2px]">
      {uuid && !failed ? (
        <img
          src={`https://mc-heads.net/avatar/${uuid}`}
          alt=""
          width={28}
          height={28}
          className="h-full w-full [image-rendering:pixelated]"
          onError={() => setFailed(true)}
        />
      ) : (
        <User className="h-4 w-4 text-sr-txt-muted" aria-hidden />
      )}
    </div>
  );
}

function Dots() {
  const t = useTranslations("smartrotom.ficus");
  return (
    <span role="status" className="inline-flex h-5 items-center gap-1.5">
      {[0, 150, 300].map((delay) => (
        <span
          key={delay}
          aria-hidden
          className="h-1.5 w-1.5 bg-sr-accent motion-safe:animate-bounce"
          style={{ animationDelay: `${delay}ms` }}
        />
      ))}
      <span className="sr-only">{t("typing")}</span>
    </span>
  );
}

function FicusTurn({ children }: { children: React.ReactNode }) {
  const t = useTranslations("smartrotom.ficus");
  return (
    <div className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3">
      <FicusAvatar />
      <div className="min-w-0">
        <p className="mb-1.5 font-display text-sm font-bold leading-8 text-sr-accent-bright">{t("name")}</p>
        {children}
      </div>
    </div>
  );
}

/** Standalone indicator while the request is in flight and no bot message exists yet. */
export function TypingRow() {
  return (
    <FicusTurn>
      <Dots />
    </FicusTurn>
  );
}

interface MessageBubbleProps {
  message: Mensaje;
  isTyping?: boolean;
  onRetry?: () => void;
  retryDisabled?: boolean;
}

const PROSE =
  "max-w-none text-[0.9375rem] leading-relaxed text-sr-txt [&_strong]:text-sr-txt [&_strong]:font-semibold [&_a]:text-sr-accent-bright [&_a]:underline";

export default function MessageBubble({ message, isTyping, onRetry, retryDisabled }: MessageBubbleProps) {
  const t = useTranslations("smartrotom.ficus");
  const isUser = message.sender === "user";
  const failed = message.status === "failed";

  const renderMessagePart = (part: MessagePart, index: number) => {
    switch (part.type) {
      case "text":
        return (
          <Markdown key={index} className={PROSE}>
            {(part.content as string).trim()}
          </Markdown>
        );
      case "biomeList":
        return <BiomeListCard key={index} biomes={part.content as string[]} />;
      case "pokemonData":
        return (
          <div key={index} className="w-full">
            <CompletePokemonCard data={part.content as any} />
          </div>
        );
      default:
        return null;
    }
  };

  if (isUser) {
    const text = message.parts
      .filter((p) => p.type === "text")
      .map((p) => String(p.content).trim())
      .join("\n");
    return (
      <div className="flex flex-col items-end gap-1.5">
        <div className="flex max-w-[85%] items-start gap-3">
          <span className="sr-only">{t("you")}</span>
          <p
            className={cn(
              "whitespace-pre-wrap break-words border border-sr-line bg-sr-panel-2 px-4 py-2 font-display text-lg font-semibold leading-snug text-sr-txt",
              "border-r-[3px]",
              failed ? "border-r-sr-bad text-sr-txt-muted" : "border-r-sr-accent",
            )}
          >
            {text}
          </p>
          <PlayerAvatar />
        </div>
        {failed && (
          <div role="alert" className="mr-11 flex items-center gap-2 text-xs text-sr-bad">
            <AlertTriangle className="h-3.5 w-3.5" aria-hidden />
            <span>{t("sendFailed")}</span>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                disabled={retryDisabled}
                className="font-semibold text-sr-txt underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent disabled:opacity-50"
              >
                {t("retry")}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <FicusTurn>
      <div className="flex flex-col gap-3">{message.parts.map((part, index) => renderMessagePart(part, index))}</div>
      {isTyping && (
        <div className="mt-2">
          <Dots />
        </div>
      )}
    </FicusTurn>
  );
}
