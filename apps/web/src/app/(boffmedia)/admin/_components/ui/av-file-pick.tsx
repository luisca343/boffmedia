"use client"

import { useRef } from "react"
import { useTranslations } from "next-intl"
import { DropZone, type IconName } from "@boffmedia/ui"

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB"]
  let value = bytes
  let unit = "B"
  for (const next of units) {
    value /= 1024
    unit = next
    if (value < 1024 || next === "GB") break
  }
  return `${new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 }).format(value)} ${unit}`
}

/** One file: dropped, or picked from the dialog. */
export function AvFilePick({
  label,
  hint,
  accept,
  icon,
  file,
  disabled,
  onChange,
}: {
  label: string
  hint: string
  accept: string
  icon: IconName
  file: File | null
  disabled?: boolean
  onChange: (file: File) => void
}) {
  const t = useTranslations("admin.form")
  const input = useRef<HTMLInputElement>(null)
  const take = (next: File | undefined) => {
    if (next && !disabled) onChange(next)
  }
  return (
    <div className="grid gap-1.5">
      <span className="font-body text-13 font-semibold text-txt-muted">{label}</span>
      <input
        ref={input}
        type="file"
        accept={accept}
        aria-label={label}
        className="hidden"
        onChange={(event) => {
          take(event.target.files?.[0])
          // Picking the same file again has to fire another change.
          event.target.value = ""
        }}
      />
      <DropZone
        file={file ? { name: file.name, size: formatBytes(file.size) } : null}
        label={t("dropFile")}
        description={hint}
        loadedLabel={t("fileReady")}
        loadedIcon={icon}
        onPick={() => {
          if (!disabled) input.current?.click()
        }}
        onDrop={(files) => take(files[0])}
      />
    </div>
  )
}
