import * as React from "react"
import { cn } from "@/lib/utils"
import { roadKind } from "./plan"

/** The plate of a road, as it hangs in the world: W red, N blue, R brown, S green. The same in every app. */
export function RoadShield({ code, className }: { code: string; className?: string }) {
  return (
    <span className={cn("vl-shield", className)} data-kind={roadKind(code) ?? undefined}>
      {code}
    </span>
  )
}
