"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell";
import { useNotesTheme } from "../../_hooks/useNotesTheme";
import { NT_SCOPE, useModeClass } from "./ThemedLayer";

// Scrim over the shared ModalShell (portal, role=dialog, aria-modal, focus trap and
// restore, Esc, scroll lock). Children supply their own panel (MODAL_PANEL + sizing).
// `label` is the dialog's accessible name and is required. At m-phone the dialog is a
// bottom sheet: the scrim aligns its child to the bottom.
export function Overlay({
  onClose,
  label,
  align = "start",
  children,
}: {
  onClose: () => void;
  label: string;
  align?: "start" | "center";
  children: ReactNode;
}) {
  // The rotulador colour is an inline style, not part of the static scope string, so it
  // rides an inner display:contents wrapper (same trick as ThemedLayer here).
  const { rootStyle } = useNotesTheme();
  const mode = useModeClass();
  // The element that opened the dialog, read while it still has focus. ModalShell reads it after the
  // first commit, by which time a field with `autoFocus` (the palette) already holds focus, so on close it
  // would "restore" focus to a node that is gone and the player would land on <body>.
  const [opener] = useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );
  useEffect(
    () => () => {
      if (opener && opener !== document.body && opener.isConnected) opener.focus();
    },
    [opener],
  );
  return (
    <ModalShell
      onClose={onClose}
      label={label}
      scope={`${NT_SCOPE} ${mode}`.trim()}
      scrimClassName={`z-[100] flex justify-center bg-[rgb(12_16_28/.45)] animate-in fade-in m-phone:items-end ${
        align === "center" ? "items-center p-4" : "items-start px-4 pb-4 pt-[8vh] [@media(max-height:600px)]:pt-4"
      }`}
    >
      <div style={{ display: "contents", ...rootStyle }}>{children}</div>
    </ModalShell>
  );
}

// `.dlg`: raise surface, radius 16, 1px line2, rotulador shadow. Bottom sheet at m-phone.
export const MODAL_PANEL =
  "animate-nt-pop motion-reduce:animate-none flex max-h-[calc(100dvh-2rem)] min-h-0 flex-col overflow-hidden rounded-[16px] border border-nt-line2 bg-nt-raise text-nt-ink shadow-[var(--nt-shadow)] m-phone:max-h-[92dvh] m-phone:max-w-none m-phone:rounded-b-none m-phone:rounded-t-[18px]";
