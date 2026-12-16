"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

export interface FlashMessage {
  text: string;
  /** Deshacer: shown (and kept 5 s) when present. */
  undo?: () => void;
}

const PLAIN_MS = 2600;
const UNDO_MS = 5000;

/** One toast at a time. A message with `undo` stays for the undo window (matching useUndo's 5 s). */
export function useFlash() {
  const [flash, setFlash] = useState<FlashMessage | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setFlash(null);
  }, []);

  const show = useCallback(
    (text: string, undo?: () => void) => {
      if (timer.current) clearTimeout(timer.current);
      setFlash({ text, undo });
      timer.current = setTimeout(() => setFlash(null), undo ? UNDO_MS : PLAIN_MS);
    },
    [],
  );

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return { flash, show, dismiss };
}

/** role="status" toast; «Deshacer» runs the undo and closes. */
export function Flash({ flash, onDismiss }: { flash: FlashMessage | null; onDismiss: () => void }) {
  const t = useTranslations("chatapp");
  if (!flash) return null;
  return (
    <div className="flash" role="status">
      <span>{flash.text}</span>
      {flash.undo && (
        <button
          type="button"
          onClick={() => {
            flash.undo?.();
            onDismiss();
          }}
        >
          {t("common.undo")}
        </button>
      )}
    </div>
  );
}
