"use client"

import type { ReactNode } from "react"
import { Button } from "@boffmedia/ui"

/** Goes back one page, or home when there is nothing to go back to (a link
 *  opened in a new tab, a typed URL). The 404 used to link to `/back`, which is
 *  not a route, so "back" led to a second 404. */
export function HistoryBackButton({ children }: { children: ReactNode }) {
  return (
    <Button
      variant="ghost"
      icon="arrowLeft"
      onClick={() => {
        if (window.history.length > 1) window.history.back()
        else window.location.assign("/")
      }}
    >
      {children}
    </Button>
  )
}
