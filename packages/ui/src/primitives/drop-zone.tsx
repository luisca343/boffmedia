"use client"

import * as React from "react"
import { cn } from "../cn"
import { CAPTION_11 } from "./caption"
import { StatusTag } from "./tag"
import { Icon, type IconName } from "./icon"

/** The loaded file, already formatted for display — the caller owns the units. */
export interface DropZoneFile {
  name: string
  /** Human-readable size, e.g. "1.2 MB". */
  size: string
  /** Free-form second line next to the size, e.g. dimensions. */
  meta?: string
}

export interface DropZoneProps {
  file?: DropZoneFile | null
  /** Headline in the empty state. */
  label: string
  /** Mono sub-line in the empty state, typically the accepted extensions. */
  description?: string
  /** Status text once a file is loaded. */
  loadedLabel: string
  /** Icon for the loaded row. */
  loadedIcon?: IconName
  /** Opens the caller's file dialog. Also fired on drop when `onDrop` is absent. */
  onPick: () => void
  /** Receives the dropped files. Without it a drop falls back to `onPick`. */
  onDrop?: (files: File[]) => void
  className?: string
}

/** The files of a drop event, in the order the browser lists them. */
export function filesFromDataTransfer(dt: Pick<DataTransfer, "files"> | null | undefined): File[] {
  return dt?.files ? Array.from(dt.files) : []
}

/**
 * File drop target: empty / dragging / loaded. A native button, so Enter and
 * Space work. A drop hands the files to `onDrop`, or opens the picker through
 * `onPick` when the caller has no drop intake.
 */
export function DropZone({
  file,
  label,
  description,
  loadedLabel,
  loadedIcon = "cube",
  onPick,
  onDrop,
  className,
}: DropZoneProps) {
  const [over, setOver] = React.useState(false)
  if (file) {
    return (
      <button
        type="button"
        onClick={onPick}
        className={cn(
          "flex w-full flex-row items-center gap-2.5 text-left cursor-pointer p-3 bg-panel border border-solid focus-ring",
          "border-[color-mix(in_srgb,var(--ok)_40%,var(--line))]",
          className,
        )}
      >
        <Icon name={loadedIcon} size={20} className="text-ok shrink-0" />
        <span className="block min-w-0 flex-1">
          <span className="block font-mono text-13 text-txt font-semibold truncate">{file.name}</span>
          <span className="block font-mono text-11 text-txt-dim">
            {file.size}
            {file.meta ? ` · ${file.meta}` : ""}
          </span>
        </span>
        <StatusTag icon="check">{loadedLabel}</StatusTag>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={onPick}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const files = filesFromDataTransfer(e.dataTransfer)
        if (onDrop) onDrop(files)
        else onPick()
      }}
      className={cn(
        "flex w-full flex-col items-center gap-1.5 text-center cursor-pointer py-5 px-3.5 bg-panel border border-dashed focus-ring",
        "transition-[border-color,background] duration-fast ease-std",
        over ? "border-accent bg-accent-soft" : "border-line-2 hover:border-accent hover:bg-accent-soft",
        className,
      )}
    >
      <Icon name="upload" size={22} className={over ? "text-accent-bright" : "text-txt-dim"} />
      <span className="block text-14 font-semibold text-txt">{label}</span>
      {description ? <span className={cn(CAPTION_11, "block text-txt-dim")}>{description}</span> : null}
    </button>
  )
}
