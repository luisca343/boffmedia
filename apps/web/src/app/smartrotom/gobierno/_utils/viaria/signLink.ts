import { env } from "@/config/env.public"
import { cartelDirection, type SignDraft } from "./signs"

/** The link to a sign as a picture: `/smartrotom/cartel` reads `tipo`, `via` and, per line, `destN`, `distN`, `dirN`. */
export function signShareUrl({ roadCode, rows }: Pick<SignDraft, "roadCode" | "rows">): string {
  const query = new URLSearchParams({ tipo: "autopista", via: roadCode.trim() })
  rows.forEach((row, i) => {
    query.set(`dest${i + 1}`, row.destination.trim())
    query.set(`dist${i + 1}`, row.distance)
    query.set(`dir${i + 1}`, cartelDirection(row.direction))
  })
  return `${env.NEXT_PUBLIC_URL}/smartrotom/cartel?${query}`
}
