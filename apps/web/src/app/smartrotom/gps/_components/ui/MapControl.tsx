import * as React from "react"
import { cn } from "@/lib/utils"

/** The vertical stack of map controls on the right edge. The group carries the name, the buttons carry the verbs. */
export function GpMapControl({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-col gap-2", className)}>
      {children}
    </div>
  )
}
