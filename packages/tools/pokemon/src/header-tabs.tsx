"use client"

import { Tabs, type TabsProps } from "@boffmedia/ui"

/**
 * The view switch of a tool header. A thin wrapper over the shared `Tabs` that
 * fits it into the 52px bar: `-my-2` cancels the bar's vertical padding so the
 * tab strip (40px) sits inside the row without growing it, the bottom rule is
 * dropped (the bar already draws one), and the strip scrolls rather than wraps
 * when the row is tight.
 */
export function HeaderTabs({ className, ...props }: TabsProps) {
  return (
    <Tabs
      {...props}
      className={[
        "-my-2 min-w-0 max-w-full overflow-x-auto border-b-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    />
  )
}
