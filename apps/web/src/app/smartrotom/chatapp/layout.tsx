import type { ReactNode } from "react";
import "./chatapp.css";

/**
 * ChatApp shell: the stylesheet only. The `.ca` root (skin, theme, ink) lives in ChatApp and sizes
 * itself to the area under the Rotom navbar, so nothing here adds a height.
 */
export default function ChatAppLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <>{children}</>;
}
