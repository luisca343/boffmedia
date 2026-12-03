"use client";
import { useEffect, useLayoutEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Send } from "@boffmedia/ui";

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  disabled?: boolean;
}

export default function ChatInput({ value, onChange, onSend, disabled }: ChatInputProps) {
  const t = useTranslations("smartrotom.ficus");
  const ref = useRef<HTMLTextAreaElement>(null);
  const canSubmit = !!value.trim() && !disabled;

  useEffect(() => {
    ref.current?.focus();
  }, []);

  // Auto-grow up to the CSS max-height (~6 lines), then scroll.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    e.preventDefault();
    if (canSubmit) onSend();
  };

  return (
    <div className="shrink-0 border-t border-sr-line bg-sr-panel px-5 pb-3 pt-3">
      <div className="mx-auto w-full max-w-3xl">
        <div className="flex items-end gap-2 border border-sr-line-2 bg-sr-bg p-1.5 pl-3.5 transition-colors focus-within:border-sr-accent">
          <textarea
            ref={ref}
            rows={1}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            aria-label={t("placeholder")}
            placeholder={t("placeholder")}
            className="max-h-36 min-h-[2.25rem] flex-1 resize-none overflow-y-auto bg-transparent py-1.5 text-[0.9375rem] leading-normal text-sr-txt placeholder:text-sr-txt-dim focus-visible:outline-none"
          />
          <button
            type="button"
            onClick={onSend}
            disabled={!canSubmit}
            aria-label={t("send")}
            className="grid h-9 w-11 shrink-0 place-items-center bg-sr-accent text-sr-accent-ink transition-colors cut cut-edge-slant [--cut:7px] hover:bg-sr-accent-bright focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sr-accent focus-visible:ring-offset-2 focus-visible:ring-offset-sr-bg disabled:bg-sr-panel-2 disabled:text-sr-txt-dim"
          >
            <Send className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <p className="mt-1.5 text-[0.6875rem] text-sr-txt-dim">{t("inputHint")}</p>
      </div>
    </div>
  );
}
