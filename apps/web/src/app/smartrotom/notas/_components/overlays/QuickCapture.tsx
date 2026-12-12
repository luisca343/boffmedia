"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { subscribeCapture } from "@/services/mcef/mcefApi";
import { CAPTURE_MAX, LocationChip } from "../CaptureBox";
import { Button, Icon, IconButton, Kbd, MODAL_PANEL, Overlay } from "../ui";

// Captura rápida en el juego (RF-62): Ctrl Alt C opens this box over whatever Notas is showing, the
// player types, and «A la Bandeja» stores it as a capture from the game, with where they stand when
// «Con ubicación» is on. The page mounts it only inside the game (isMinecraft), so a plain browser
// has no trace of it. Re-created in SL6: the old overlay went away with the SL1 rewrite.
//
// The key reaches the page two ways: the mod pushes a `teras:capture` event, and the page hears the
// chord itself when focus is in it. A text field inside the screen eats keys before the mod's
// handler, which is why the page needs its own listener too. Opening is idempotent, so a press that
// arrives both ways opens one box.
export function QuickCaptureHost({
  onAdd,
}: {
  /** Stores the capture; resolves false when it was not saved (the text stays). */
  onAdd: (text: string, withLocation: boolean) => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeCapture(() => setOpen(true));
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || !e.ctrlKey || !e.altKey || e.metaKey || e.shiftKey) return;
      if (e.code !== "KeyC" && e.key.toLowerCase() !== "c") return;
      e.preventDefault();
      setOpen(true);
    };
    // Capture phase: the editor and the inputs stop their own keys from bubbling.
    window.addEventListener("keydown", onKey, true);
    return () => {
      unsubscribe();
      window.removeEventListener("keydown", onKey, true);
    };
  }, []);

  if (!open) return null;
  return <QuickCapture onAdd={onAdd} onClose={() => setOpen(false)} />;
}

function QuickCapture({
  onAdd,
  onClose,
}: {
  onAdd: (text: string, withLocation: boolean) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("notas");
  const [text, setText] = useState("");
  const [loc, setLoc] = useState(false);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const empty = text.trim() === "";

  const save = useCallback(async () => {
    if (inFlight.current || empty) return;
    inFlight.current = true;
    setBusy(true);
    try {
      if (await onAdd(text, loc)) onClose();
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [empty, loc, onAdd, onClose, text]);

  const title = t("capture.quickTitle");
  return (
    <Overlay onClose={onClose} label={title} align="center">
      <div className={`${MODAL_PANEL} w-full max-w-[460px]`}>
        <div className="flex items-center gap-2.5 border-b border-nt-line py-3.5 pl-[18px] pr-3">
          <h2 className="m-0 min-w-0 flex-1 truncate font-nt-display text-[21px] font-bold [font-variation-settings:'wdth'_84]">
            {title}
          </h2>
          <Kbd>{t("capture.quickHint")}</Kbd>
          <IconButton onClick={onClose} aria-label={t("capture.quickClose")}>
            <Icon name="x" size={18} />
          </IconButton>
        </div>
        <div className="px-[18px] py-4">
          <textarea
            autoFocus
            value={text}
            maxLength={CAPTURE_MAX}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void save();
              }
            }}
            placeholder={t("capture.quickPlaceholder")}
            aria-label={t("capture.text")}
            className="block h-[110px] w-full resize-none rounded-lg border border-nt-line2 bg-nt-paper px-3 py-2.5 leading-normal text-nt-ink placeholder:text-nt-ink3"
          />
          <div className="mt-2.5">
            <LocationChip on={loc} onChange={setLoc} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-nt-line px-[18px] py-3">
          <Button variant="neutral" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </Button>
          <Button variant="accent" disabled={empty} loading={busy} onClick={() => void save()}>
            {t("capture.toInbox")}
          </Button>
        </div>
      </div>
    </Overlay>
  );
}
