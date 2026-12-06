import * as React from "react"
import { CAPTION } from "@boffmedia/ui"
import { cn } from "@boffmedia/ui/cn"
import { cssVars } from "./theme"

// role seal (attacker / defender), tinted with --cxc.
export function RoleTag({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <span
      className={cn("cut cut-edge-slant slant-4 inline-flex items-center gap-[0.4375rem] border border-solid px-[0.5625rem] py-[0.3125rem]", CAPTION, "font-bold")}
      style={cssVars({
        "--cxc": color,
        color: "var(--cxc, var(--accent))",
        borderColor: "color-mix(in srgb, var(--cxc, var(--accent)) 40%, transparent)",
        // The slants are painted geometry, so they need the border colour by name.
        "--cut-line": "color-mix(in srgb, var(--cxc, var(--accent)) 40%, transparent)",
        background: "color-mix(in srgb, var(--cxc, var(--accent)) 9%, transparent)",
      })}
    >
      <i className="cut slant-4 h-1.5 w-1.5" style={{ background: "var(--cxc, var(--accent))" }} aria-hidden="true" />
      {children}
    </span>
  )
}
