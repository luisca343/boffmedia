"use client"

import { useRef, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Field, Icon, Input, toast } from "@boffmedia/ui"
import type { BundledWorld } from "@/services/api/boffmedia/packsService"
import { AvAction } from "../ui/av-kit"
import { uploadOverrideBlob, uploadPercent } from "./upload-blob"

export function BundledWorldsEditor({
  value,
  onChange,
}: {
  value: BundledWorld[]
  onChange: (worlds: BundledWorld[]) => void
}) {
  const t = useTranslations("admin.packs")
  const [folder, setFolder] = useState("")
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState<number>()
  const zipInputRef = useRef<HTMLInputElement>(null)

  const folderExists = value.some((w) => w.folder.toLowerCase() === folder.toLowerCase())

  const addWorld = async (file: File | undefined) => {
    if (!file) return
    if (!folder.trim()) {
      toast({ tone: "warn", title: t("worlds.label"), msg: t("worlds.folderRequired") })
      return
    }
    if (folderExists) {
      toast({ tone: "bad", title: t("worlds.label"), msg: t("worlds.duplicateFolder") })
      return
    }

    setUploading(true)
    try {
      const result = await uploadOverrideBlob(file, (_state, done) => setProgress(done))
      if (!result.ok) {
        const reason = result.message ?? t("importFailedUpload")
        toast({ tone: "bad", title: t("blobFailed"), msg: `${file.name} · ${reason}` })
        return
      }

      // Add to worlds list
      const newWorld: BundledWorld = {
        folder: folder.trim(),
        source: {
          kind: 'override',
          blobSha512: result.sha512,
        },
        sizeBytes: result.fileSize,
        sha512: result.sha512,
      }

      onChange([...value, newWorld])
      setFolder("")
      toast({ tone: "ok", title: t("worlds.label"), msg: t("worlds.worldsEdited") })
    } finally {
      setUploading(false)
      setProgress(undefined)
    }
  }

  const removeWorld = (index: number) => {
    onChange(value.filter((_, i) => i !== index))
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field label={t("worlds.folder")} hint={t("worlds.folderHint")}>
            <Input
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              placeholder={t("worlds.folderPlaceholder")}
              disabled={uploading}
            />
            {folderExists && (
              <p className="mt-1 text-13 text-bad-text">{t("worlds.duplicateFolder")}</p>
            )}
          </Field>
        </div>
        <Button
          size="sm"
          icon="upload"
          loading={uploading}
          disabled={uploading || !folder.trim() || folderExists || value.length >= 1}
          onClick={() => zipInputRef.current?.click()}
        >
          {progress === undefined ? t("worlds.upload") : uploadPercent(progress)}
        </Button>
        <input
          ref={zipInputRef}
          type="file"
          accept=".zip"
          hidden
          onChange={(e) => {
            void addWorld(e.target.files?.[0])
            e.target.value = ""
          }}
        />
      </div>

      {value.length > 0 && (
        <div className="flex flex-col border-t border-solid border-line">
          {value.map((world, idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 border-b border-solid border-line py-2.5"
            >
              <Icon name="folder" size={16} className="shrink-0 text-txt-dim" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-body text-14 font-semibold text-txt">{world.folder}</div>
                <div className="font-body text-13 text-txt-dim">
                  {Math.max(1, Math.round(world.sizeBytes / 1024 / 1024))} MB
                </div>
              </div>
              <AvAction name="trash" aria-label={t("worlds.remove")} onClick={() => removeWorld(idx)} />
            </div>
          ))}
        </div>
      )}

      {value.length === 0 && (
        <p className="text-13 text-txt-muted">{t("worlds.none")}</p>
      )}
    </div>
  )
}
