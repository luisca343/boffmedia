/** What the `.ca` root renders; the light/dark choice derives from the platform theme (`useRotomMode`). */
export type ResolvedTheme = "light" | "dark";

export type ChatSkin = "clasico" | "puerto";

export interface Ink {
  id: string;
  name: string;
  /** Light-theme ink (also the fill of buttons, in both themes). */
  hex: string;
  /** Ink as text/outline on the noche theme. */
  dark: string;
  /** Own-message bubble tint, light / noche. */
  me: string;
  meD: string;
}

export const INKS: readonly Ink[] = [
  { id: "verde", name: "Verde", hex: "#008069", dark: "#00a884", me: "#d9fdd3", meD: "#005c4b" },
  { id: "cobalto", name: "Cobalto", hex: "#1f4fd8", dark: "#9db8ff", me: "#dce6ff", meD: "#1d3a7a" },
  { id: "marea", name: "Marea", hex: "#0b6e79", dark: "#6fd3de", me: "#d3f0f2", meD: "#0d4f57" },
  { id: "granate", name: "Granate", hex: "#a32848", dark: "#ff9db5", me: "#fbe1e7", meD: "#5e1a2e" },
  { id: "anochecer", name: "Anochecer", hex: "#5b3fc4", dark: "#b9a6ff", me: "#e6defe", meD: "#3a2a7a" },
  { id: "pizarra", name: "Pizarra", hex: "#33475b", dark: "#b4c6d8", me: "#e2e8ee", meD: "#2b3b4c" },
];

/** Ink used while the player has not picked one: Verde for Clásico, Cobalto for Puerto. */
export const DEFAULT_INK_ID: Record<ChatSkin, string> = { clasico: "verde", puerto: "cobalto" };

export interface InkVars {
  "--ink": string;
  "--ink-t": string;
  "--me": string;
}

/** The three custom properties the .ca root wears (inline style). Unknown id falls back to the skin default. */
export function resolveInk(skin: ChatSkin, inkId: string | null, theme: ResolvedTheme | "noche" | ""): InkVars {
  const ink = INKS.find((k) => k.id === inkId) ?? INKS.find((k) => k.id === DEFAULT_INK_ID[skin]) ?? INKS[0];
  const dark = theme === "dark" || theme === "noche";
  return {
    "--ink": ink.hex,
    "--ink-t": dark ? ink.dark : ink.hex,
    "--me": dark ? ink.meD : ink.me,
  };
}
