"use client";

import type { ReactNode } from "react";
import { ModalShell } from "@/components/smartrotom/behavior/ModalShell";
import { useNotesTheme } from "../../_hooks/useNotesTheme";
import { NT_SCOPE } from "./ThemedLayer";

// Scrim over the shared ModalShell (portal, role=dialog, aria-modal, focus trap and
// restore, Esc, scroll lock). Children supply their own panel (MODAL_PANEL + sizing).
// `label` is the dialog's accessible name and is required.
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
  // The runtime accent is an inline style, not part of the static scope string, so it
  // rides an inner display:contents wrapper (same trick as ThemedLayer here).
  const { accentStyle } = useNotesTheme();
  return (
    <ModalShell
      onClose={onClose}
      label={label}
      scope={NT_SCOPE}
      scrimClassName={`z-[100] flex justify-center bg-[rgb(2_4_8/.72)] animate-in fade-in ${
        align === "center" ? "items-center" : "items-start"
      }`}
    >
      <div style={{ display: "contents", ...accentStyle }}>{children}</div>
    </ModalShell>
  );
}

export const MODAL_PANEL =
  "animate-in fade-in slide-in-from-bottom-2 overflow-hidden rounded-nt-xl border border-nt-border-2 bg-nt-panel shadow-[0_18px_50px_-12px_rgba(0,0,0,.7)]";
