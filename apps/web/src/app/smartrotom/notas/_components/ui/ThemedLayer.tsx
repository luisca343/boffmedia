"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ThemedLayer as SharedThemedLayer } from "@/components/smartrotom/behavior/ThemedLayer";
import { useNotesTheme } from "../../_hooks/useNotesTheme";

/** Notas' scope-root classes — reused by the ThemedLayer below and by Modal-like skins. */
export const NT_SCOPE = "nt-app font-nt";

const MODE_SELECTOR = ".nt-app.m-wide, .nt-app.m-narrow, .nt-app.m-compact, .nt-app.m-phone";

/**
 * The page root's layout-mode class (m-wide / m-narrow / m-compact / m-phone). Portaled layers
 * escape the root, so the `m-*:` variants only resolve inside them when the layer carries it too.
 */
export function useModeClass(): string {
  const [mode, setMode] = useState("");
  useEffect(() => {
    const read = () => {
      const root = document.querySelector(MODE_SELECTOR);
      const m = root ? Array.from(root.classList).find((c) => c.startsWith("m-")) : "";
      setMode(m ?? "");
    };
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return mode;
}

// Wraps portaled content (which escapes the `.nt-app` root) in a themed layer so
// the nt-* CSS vars + runtime accent resolve. The shared layer supplies the scope
// class + `data-theme`; the runtime accent override still needs its own inline
// style, so it rides on an inner `display:contents` div.
export function ThemedLayer({ children }: { children: ReactNode }) {
  const { rootStyle } = useNotesTheme();
  const mode = useModeClass();
  return (
    <SharedThemedLayer scope={`${NT_SCOPE} ${mode}`.trim()}>
      <div style={{ display: "contents", ...rootStyle }}>{children}</div>
    </SharedThemedLayer>
  );
}
