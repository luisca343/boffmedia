import type { ReactNode } from "react";

// `.kbd`: JetBrains Mono 11, 1px line2 stroke, radius 5. Shortcut hints only; never the sole label.
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <span className="whitespace-nowrap rounded-[5px] border border-nt-line2 px-1.5 py-1 font-nt-mono text-[11px] font-medium leading-none text-nt-ink2">
      {children}
    </span>
  );
}
