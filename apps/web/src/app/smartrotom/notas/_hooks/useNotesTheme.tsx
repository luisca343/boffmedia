"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useRotomMode, useRotomThemeStore } from "@/components/smartrotom/theme/useRotomTheme";

import { MARKERS, MARKER_KEYS, type MarkerKey } from "../_utils/colors";

export type Theme = "dark" | "light";
export type Reading = "sans" | "serif";
export type Width = "normal" | "wide";

const DEFAULT_MARKER: MarkerKey = "m1";

/** Ajustes: everything Notas owns. Light/dark is the SmartRotom platform choice (useRotomMode). */
interface LocalSettings {
  /** Rotulador colour: the highlight under the active section, the selection and new marks. */
  marker: MarkerKey;
  /** Page font. */
  reading: Reading;
  /** Page width (normal / ancho). */
  width: Width;
}

interface ThemeCtx extends LocalSettings {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  setMarker: (m: MarkerKey) => void;
  setReading: (r: Reading) => void;
  setWidth: (w: Width) => void;
  /** Inline style for the `.nt-app` root: carries the chosen rotulador colour as --nt-mk. */
  rootStyle: CSSProperties;
}

const Ctx = createContext<ThemeCtx | null>(null);
const STORAGE_KEY = "nt-tweaks";

function readStored(raw: string | null): Partial<LocalSettings> {
  if (!raw) return {};
  try {
    const p = JSON.parse(raw) as Record<string, unknown>;
    const out: Partial<LocalSettings> = {};
    if (typeof p.marker === "string" && (MARKER_KEYS as string[]).includes(p.marker)) out.marker = p.marker as MarkerKey;
    if (p.reading === "sans" || p.reading === "serif") out.reading = p.reading;
    if (p.width === "normal" || p.width === "wide") out.width = p.width;
    return out; // legacy `accent` and `theme` fields are dropped on purpose
  } catch {
    return {};
  }
}

export function NotesThemeProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<LocalSettings>({
    marker: DEFAULT_MARKER,
    reading: "sans",
    width: "normal",
  });

  // Light/dark comes from the one SmartRotom theme picker (Ajustes -> Temas), so a theme
  // Notas has no skin for still resolves to a sensible mode. The toggle below writes
  // back to that same picker rather than keeping a second, divergent preference.
  const theme = useRotomMode();
  const setRotomTheme = useRotomThemeStore((s) => s.setTheme);

  useEffect(() => {
    try {
      const stored = readStored(localStorage.getItem(STORAGE_KEY));
      setSettings((t) => ({ ...t, ...stored }));
    } catch {
      /* ignore */
    }
  }, []);

  const patch = (p: Partial<LocalSettings>) =>
    setSettings((t) => {
      const next = { ...t, ...p };
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });

  const rootStyle = useMemo<CSSProperties>(
    () => ({ ["--nt-mk" as string]: MARKERS[settings.marker].rgb }),
    [settings.marker],
  );

  const value: ThemeCtx = {
    ...settings,
    theme,
    setTheme: (t) => setRotomTheme(t),
    toggleTheme: () => setRotomTheme(theme === "dark" ? "light" : "dark"),
    setMarker: (marker) => patch({ marker }),
    setReading: (reading) => patch({ reading }),
    setWidth: (width) => patch({ width }),
    rootStyle,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useNotesTheme(): ThemeCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useNotesTheme must be used within NotesThemeProvider");
  return ctx;
}
