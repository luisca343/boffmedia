"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Field, Input, Modal, Select, toast } from "@boffmedia/ui"
import { AvFilePick } from "../../../_components/ui/av-file-pick"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import type { RandomizerRom } from "@/services/api/boffmedia/randomizer.types"

interface RomUploadModalProps {
  open: boolean
  onClose: () => void
  onUploaded: (rom: RandomizerRom) => void
  defaultPlatform?: "gba" | "nds"
}

export function RomUploadModal({
  open,
  onClose,
  onUploaded,
  defaultPlatform = "gba",
}: RomUploadModalProps) {
  const t = useTranslations("randomizer.events")
  const [name, setName] = useState("")
  const [platform, setPlatform] = useState<"gba" | "nds">(defaultPlatform)
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)

  // Reset per open so a reopened modal never carries a stale file reference.
  useEffect(() => {
    if (open) {
      setName("")
      setFile(null)
      setPlatform(defaultPlatform)
    }
  }, [open, defaultPlatform])

  const handleUpload = async () => {
    if (!file || !name.trim()) {
      toast({ tone: "bad", title: t("romsUploadError"), msg: t("romsUploadInvalid") })
      return
    }

    setUploading(true)
    try {
      const res = await RandomizerService.uploadRom(file, name, platform)
      if (res.success && res.data) {
        toast({ tone: "ok", title: t("romsUploadSuccess") })
        onUploaded(res.data)
      } else {
        toast({ tone: "bad", title: t("romsUploadError"), msg: res.userMessage })
      }
    } catch (err) {
      toast({ tone: "bad", title: t("romsUploadError"), msg: String(err) })
    } finally {
      setUploading(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={() => !uploading && onClose()}
      title={t("romsUploadTitle")}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={uploading}>
            {t("cancel")}
          </Button>
          <Button variant="pri" icon="upload" onClick={handleUpload} loading={uploading} disabled={uploading || !file || !name.trim()}>
            {uploading ? t("romsUploading") : t("romsUploadButton")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label={t("romsName")}>
          <Input
            placeholder={t("romsNamePlaceholder")}
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
            disabled={uploading}
          />
        </Field>

        <Field label={t("romsPlatform")}>
          <Select
            value={platform}
            options={[
              { value: "gba", label: "GBA" },
              { value: "nds", label: "NDS" },
            ]}
            onChange={(v) => setPlatform(v as "gba" | "nds")}
            disabled={uploading}
          />
        </Field>

        <AvFilePick
          label={t("romsFile")}
          hint=".gba, .nds, .rom, .bin"
          accept=".gba,.nds,.rom,.bin"
          icon="cube"
          file={file}
          disabled={uploading}
          onChange={setFile}
        />
      </div>
    </Modal>
  )
}
