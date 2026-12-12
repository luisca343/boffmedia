"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft";
import { readPlayerPosition } from "@/services/mcef/mcefApi";
import { titleAndBody } from "../_utils/capture";
import { Button, Icon, Kbd } from "./ui";

/** The server stores a capture of 1 to 2000 characters. */
export const CAPTURE_MAX = 2000;

// «Con ubicación» (RF-62): a toggle that exists only inside the game. Off by default, it asks
// the mod where the player stands when switched on, to show it; the capture itself reads the
// position again when it is saved. Outside the game there is nothing to toggle, so it is absent.
export function LocationChip({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const t = useTranslations("notas");
  const inGame = useIsMinecraft();
  // undefined = asking, null = the mod could not say.
  const [place, setPlace] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    if (!on) {
      setPlace(undefined);
      return;
    }
    let live = true;
    void readPlayerPosition().then((r) => {
      if (!live) return;
      const p = r.data;
      setPlace(!r.error && p && [p.x, p.y, p.z].every(Number.isFinite) ? `${Math.floor(p.x)}, ${Math.floor(p.y)}, ${Math.floor(p.z)}` : null);
    });
    return () => {
      live = false;
    };
  }, [on]);

  if (!inGame) return null;
  const text = !on
    ? t("capture.withLocation")
    : place === undefined
      ? t("capture.locating")
      : place === null
        ? t("capture.locationUnavailable")
        : t("capture.withLocationOn", { place });
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={`inline-flex h-6 max-w-full items-center gap-[5px] truncate rounded-xl px-[9px] text-xs font-semibold ${
        on ? "bg-nt-ink text-nt-paper" : "bg-nt-hover-strong text-nt-ink2 hover:bg-nt-press hover:text-nt-ink"
      }`}
    >
      <Icon name={on ? "check" : "map-pin"} size={13} />
      <span className="truncate">{text}</span>
    </button>
  );
}

// The capture box on Inicio and the Bandeja (RF-04, RF-60): type, then «A la Bandeja» (Intro) keeps
// it for later and «Crear nota» (Ctrl Intro) makes a note titled from the first line. The box clears
// only once the page reports success (resolving `false` keeps the text), and a ref guards the
// in-flight call so a double press stores one capture or makes one note.
export function CaptureBox({
  onCreate,
  onInbox,
  placeholder,
  className = "",
}: {
  /** Creates the note and opens it. Resolve `false` when it failed so the text is kept. Omit it on the Bandeja. */
  onCreate?: (init: { title: string; content: string }) => Promise<boolean | void> | boolean | void;
  /** Stores the capture in the Bandeja. Resolve `false` when it failed so the text is kept. */
  onInbox?: (text: string, withLocation: boolean) => Promise<boolean>;
  placeholder?: string;
  className?: string;
}) {
  const t = useTranslations("notas");
  const [text, setText] = useState("");
  const [loc, setLoc] = useState(false);
  const [busy, setBusy] = useState<"note" | "inbox" | null>(null);
  const inFlight = useRef(false);
  const empty = text.trim() === "";

  const run = async (kind: "note" | "inbox") => {
    if (inFlight.current || empty) return;
    inFlight.current = true;
    setBusy(kind);
    try {
      const ok =
        kind === "note"
          ? await onCreate?.(titleAndBody(text))
          : await onInbox?.(text, loc);
      if (ok !== false) {
        setText("");
        setLoc(false);
      }
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  return (
    <div
      className={`mt-4 rounded-[14px] border-[1.5px] border-nt-ink bg-nt-raise shadow-[4px_5px_0_rgb(var(--nt-mk))] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-nt-pen ${className}`}
    >
      <textarea
        value={text}
        maxLength={CAPTURE_MAX}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
          if ((e.ctrlKey || e.metaKey) && onCreate) {
            e.preventDefault();
            void run("note");
          } else if (!e.ctrlKey && !e.metaKey && onInbox) {
            e.preventDefault();
            void run("inbox");
          }
        }}
        placeholder={placeholder ?? t("home.prompt")}
        aria-label={t("capture.text")}
        className="block min-h-16 w-full resize-none border-0 bg-transparent px-4 pb-1 pt-3.5 text-[16px] leading-normal text-nt-ink outline-none placeholder:text-nt-ink3 focus-visible:!outline-none m-compact:min-h-10 m-compact:pt-[9px] m-compact:text-[14.5px]"
      />
      <div className="flex flex-wrap items-center gap-2 py-2 pl-3.5 pr-2.5 pb-2.5">
        {onInbox && <LocationChip on={loc} onChange={setLoc} />}
        <span className="min-w-0 flex-1 m-phone:basis-full m-phone:[height:0]" />
        <span className="inline-flex items-center gap-1.5 text-xs text-nt-ink3 m-phone:hidden">
          {onInbox && (
            <>
              <Kbd>{t("capture.keyEnter")}</Kbd> {t("capture.hintInbox")}
              {onCreate && <span aria-hidden="true">·</span>}
            </>
          )}
          {onCreate && (
            <>
              <Kbd>{t("capture.convertHint")}</Kbd> {t("capture.hintNote")}
            </>
          )}
        </span>
        {onCreate && (
          <Button
            variant={onInbox ? "neutral" : "accent"}
            size={onInbox ? "sm" : "md"}
            disabled={empty || busy === "inbox"}
            loading={busy === "note"}
            onClick={() => void run("note")}
            className="m-phone:flex-1"
          >
            {!onInbox && <Icon name="plus" size={18} />}
            {t("capture.toNote")}
          </Button>
        )}
        {onInbox && (
          <Button
            variant="accent"
            size="sm"
            disabled={empty || busy === "note"}
            loading={busy === "inbox"}
            onClick={() => void run("inbox")}
            className="m-phone:flex-1"
          >
            {t("capture.toInbox")}
          </Button>
        )}
      </div>
    </div>
  );
}
