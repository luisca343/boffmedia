import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * The frame every Boffmedia page that is not a hub or a full-viewport tool sits
 * in. Three page patterns share the site, and they differ in their TOP, never in
 * their edge:
 *
 * - **Index** — a list or board people scan (`/eventos`, `/foro`, `/app`, legal).
 *   `<PageFrame>` + `<ToolHeader title sub meta actions />` as its first child.
 * - **Hub** — a section's front door with art (`/herramientas`, `/pokemon`).
 *   A full-bleed hero (`VideoHero`, `CategoryLanding`) and then its own
 *   `wrap-wide` content. Hubs do not use this frame because the hero is the top.
 * - **Detail** — one thing (`/eventos/[id]`, `/u/[handle]`): a banner, then
 *   content in `wrap-wide`.
 *
 * One edge: `wrap-wide`, so a title never jumps sideways when you move between
 * sections. A page that holds prose limits the MEASURE of its text column, not
 * the frame — narrowing the frame is what made legal and the event form sit
 * 110px further in than everything around them at 1920.
 *
 * Small flows that are one card in the middle of the screen (sign-in, authorise
 * the app, redeem an invite) are not pages in this sense and keep their own
 * centred layout.
 */
export function PageFrame({ className, children, ...rest }: React.ComponentPropsWithoutRef<"main">) {
  return (
    <main data-ds="boffmedia" className={cn("wrap-wide pb-[5.625rem] pt-[2.125rem]", className)} {...rest}>
      {children}
    </main>
  )
}
