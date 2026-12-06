"use client"

import { CopyButton as KitCopyButton } from "@boffmedia/ui"

// copy `text` to the clipboard with confirmation (primitive CopyButton; its
// default failure feedback is the translated error toast).
export function CopyButton({
  text,
  label,
  copiedLabel,
}: {
  text: string | (() => string)
  label: string
  copiedLabel: string
}) {
  return <KitCopyButton text={text} label={label} copiedLabel={copiedLabel} size="md" />
}
