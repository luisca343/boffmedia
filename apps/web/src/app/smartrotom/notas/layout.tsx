import type { ReactNode } from "react";
import { NotesThemeProvider } from "./_hooks/useNotesTheme";
import "./notas.css";

export default function NotesLayout({ children }: { children: ReactNode }) {
  return <NotesThemeProvider>{children}</NotesThemeProvider>;
}
