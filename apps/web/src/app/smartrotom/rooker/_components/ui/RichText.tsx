"use client"

import { Fragment } from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { linkify } from "../../_utils/linkify"

/**
 * A trino's body, with #etiquetas and @menciones lit up and linked.
 *
 * `linkify` does the splitting (trailing punctuation stays outside the link, e-mail
 * addresses are left alone, tags follow the server's charset), and the original
 * spacing and line breaks survive the round trip — a timeline that silently collapses
 * a reader's blank lines is rewriting what they wrote.
 *
 * A #tag goes to the search column (`buscar?q=%23tag`). An @mention is a real link to
 * the trainer's profile; hosts that have the reading pane pass `onMention` and the
 * click opens the profile there instead of leaving the column.
 */
export interface RichTextProps {
  text: string
  className?: string
  /** Open `@handle` somewhere other than a page navigation (the reading pane). */
  onMention?: (handle: string) => void
}

export function RichText({ text, className, onMention }: RichTextProps) {
  const segments = linkify(String(text))

  return (
    <span className={cn("whitespace-pre-wrap break-words text-rk-fg [overflow-wrap:anywhere]", className)}>
      {segments.map((seg, i) => {
        if (seg.type === "tag") {
          return (
            <Link
              key={i}
              href={`/smartrotom/rooker/buscar?q=${encodeURIComponent(seg.value.replace("＃", "#"))}`}
              onClick={(e) => e.stopPropagation()}
              className="font-medium text-rk-link hover:underline"
            >
              {seg.value}
            </Link>
          )
        }
        if (seg.type === "mention") {
          return (
            <Link
              key={i}
              href={`/smartrotom/rooker/${seg.handle}`}
              onClick={(e) => {
                e.stopPropagation()
                if (onMention) {
                  e.preventDefault()
                  onMention(seg.handle)
                }
              }}
              className="font-medium text-rk-link hover:underline"
            >
              {seg.value}
            </Link>
          )
        }
        return <Fragment key={i}>{seg.value}</Fragment>
      })}
    </span>
  )
}
