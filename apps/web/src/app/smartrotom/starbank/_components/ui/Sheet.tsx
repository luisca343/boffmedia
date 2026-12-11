"use client";
import * as React from "react";
import { useTranslations } from "next-intl";
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell";
import { Ico } from "./icons";

/** The `.sb-app` scope-root classes, so the portaled sheet keeps its tokens and focus ring. */
const SB_SCOPE = "sb-app font-sb text-sb-fg";

type SheetProps = {
  eyebrow?: React.ReactNode;
  onClose: () => void;
  width?: number;
  children: React.ReactNode;
} & (
  | { title: string; label?: string }
  // A non-text title needs an explicit accessible name.
  | { title: React.ReactNode; label: string }
);

/**
 * Right-hand slide-over over a scrim, built on the shared `ModalShell` (portal, dialog
 * semantics, focus trap and restore, Escape, scroll lock). The dialog is named by `label`,
 * or by `title` when that is plain text.
 */
export function Sheet({ title, label, eyebrow, onClose, width = 720, children }: SheetProps) {
  const t = useTranslations("starbank");
  const name = label ?? (typeof title === "string" ? title : "");
  return (
    <ModalShell
      onClose={onClose}
      label={name}
      scope={SB_SCOPE}
      scrimClassName="z-[60] grid animate-in place-items-end bg-[rgba(7,17,42,0.45)] backdrop-blur-[4px] fade-in animate-duration-200 motion-reduce:animate-none"
      className="relative flex h-full animate-in flex-col border-l border-sb-border bg-sb-surface slide-in-from-right animate-duration-300 motion-reduce:animate-none"
    >
      <div style={{ width: `min(${width}px, 100vw)` }} className="flex h-full min-h-0 flex-col">
        <div className="border-b border-sb-border py-[1.125rem] pl-[1.375rem] pr-16">
          {eyebrow ? <div className="mb-0.5 text-[0.6875rem] uppercase tracking-[0.1em] text-sb-fg-muted">{eyebrow}</div> : null}
          <h2 className="m-0 font-sb-display text-[1.25rem] font-semibold tracking-[-0.01em] text-sb-fg">{title}</h2>
        </div>
        <div className="flex flex-1 flex-col gap-5 overflow-auto px-[1.375rem] py-5">{children}</div>
      </div>
      {/* Last in the DOM so the first focus lands on the content (an autoFocus field keeps it);
          placed top-right by position. */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t("common.close")}
        className="absolute right-[1.375rem] top-[1.125rem] grid size-10 place-items-center rounded-sb-md border border-sb-border bg-sb-surface text-sb-fg-2 transition-colors hover:bg-sb-surface-2"
      >
        <Ico name="x" size={16} />
      </button>
    </ModalShell>
  );
}
