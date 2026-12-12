"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { titleAndBody } from "../_utils/capture";
import { Button, Icon, Kbd } from "./ui";

// The capture box on Inicio (RF-04): type, press "Crear nota" or Ctrl Intro, and a note titled
// from the first line is created; the page opens it. The box clears only once the page reports
// success (`onCreate` resolving to `false` keeps the text), and a ref guards the in-flight call so
// a double press makes one note.
export function CaptureBox({
  onCreate,
  className = "",
}: {
  /** Creates the note and opens it. Resolve `false` when it failed so the text is kept. */
  onCreate: (init: { title: string; content: string }) => Promise<boolean | void> | boolean | void;
  className?: string;
}) {
  const t = useTranslations("notas");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const empty = text.trim() === "";

  const submit = async () => {
    if (inFlight.current || empty) return;
    inFlight.current = true;
    setBusy(true);
    try {
      const ok = await onCreate(titleAndBody(text));
      if (ok !== false) setText("");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  return (
    <div
      className={`mt-4 rounded-[14px] border-[1.5px] border-nt-ink bg-nt-raise shadow-[4px_5px_0_rgb(var(--nt-mk))] focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-nt-pen ${className}`}
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            void submit();
          }
        }}
        placeholder={t("home.prompt")}
        aria-label={t("capture.text")}
        className="block min-h-16 w-full resize-none border-0 bg-transparent px-4 pb-1 pt-3.5 text-base leading-normal text-nt-ink outline-none placeholder:text-nt-ink3 focus-visible:!outline-none m-compact:min-h-10 m-compact:pt-[9px] m-compact:text-[14.5px]"
      />
      <div className="flex flex-wrap items-center gap-2 py-2 pl-3.5 pr-2.5 pb-2.5">
        <span className="min-w-0 flex-1 m-phone:basis-full m-phone:[height:0]" />
        <span className="inline-flex items-center gap-1.5 text-xs text-nt-ink3 m-phone:hidden">
          <Kbd>{t("capture.convertHint")}</Kbd>
        </span>
        <Button variant="accent" disabled={empty} loading={busy} onClick={() => void submit()} className="m-phone:flex-1">
          <Icon name="plus" size={18} />
          {t("capture.toNote")}
        </Button>
      </div>
    </div>
  );
}
