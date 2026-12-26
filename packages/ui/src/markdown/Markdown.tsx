import * as React from "react"

import { cn } from "../cn"
import { SafeMarkdown } from "./SafeMarkdown"
import { MARKDOWN_BREAKS_CLASS, MARKDOWN_CLASS } from "./styles"

export interface MarkdownProps {
  children: string
  className?: string
  /** Keep the author's single line breaks. For text typed in a plain box (a
   *  pack's description or release notes), which may hold no Markdown at all. */
  breaks?: boolean
  onOpenLink?: (url: string) => void
}

/** First-party Markdown renderer with the shared Boffmedia typography preset. */
export function Markdown({ children, className, breaks, onOpenLink }: MarkdownProps) {
  return (
    <SafeMarkdown className={cn(MARKDOWN_CLASS, breaks && MARKDOWN_BREAKS_CLASS, className)} onOpenLink={onOpenLink}>
      {children}
    </SafeMarkdown>
  )
}
