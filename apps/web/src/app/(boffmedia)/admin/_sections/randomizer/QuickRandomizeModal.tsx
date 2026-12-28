"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Field, Input, Modal, Select, Spinner, toast } from "@boffmedia/ui"
import { AvFilePick } from "../../_components/ui/av-file-pick"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import type { RandomizerPreset } from "@/services/api/boffmedia/randomizer.types"

/**
 * Direct, event-less randomization: upload a ROM, run it against a stored preset
 * on the server, and download the randomized result.
 */
export function QuickRandomizeModal({
  preset,
  initialSeed,
  onClose,
}: {
  preset: RandomizerPreset
  initialSeed?: string
  onClose: () => void
}) {
  const t = useTranslations("randomizer.quick")
  const [platform, setPlatform] = useState<"gba" | "nds">("gba")
  const [seed, setSeed] = useState(initialSeed ?? "")
  const [file, setFile] = useState<File | null>(null)
  const [running, setRunning] = useState(false)

  const takeFile = (next: File) => {
    setFile(next)
    if (next.name.toLowerCase().endsWith(".nds")) setPlatform("nds")
    else if (next.name.toLowerCase().endsWith(".gba")) setPlatform("gba")
  }

  const handleRun = async () => {
    if (!file) {
      toast({ tone: "bad", title: t("selectRom") })
      return
    }
    setRunning(true)
    try {
      const blob = await RandomizerService.quickRandomize(
        preset.id,
        platform,
        file,
        seed.trim() ? Number(seed.trim()) : undefined,
      )
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `randomized-${preset.name}.${platform}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      toast({ tone: "ok", title: t("done") })
      onClose()
    } catch (err) {
      toast({ tone: "bad", title: t("error"), msg: String(err) })
    } finally {
      setRunning(false)
    }
  }

  return (
    <Modal
      open
      onClose={() => !running && onClose()}
      size="sm"
      title={t("title")}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={running}>
            {t("cancel")}
          </Button>
          <Button variant="pri" icon={running ? undefined : "play"} onClick={handleRun} disabled={running || !file}>
            {running && <Spinner size={16} />}
            {running ? t("running") : t("run")}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="font-body text-14 text-txt-muted">{preset.name}</p>
        <AvFilePick
          label={t("dropZone")}
          hint=".gba, .nds"
          accept=".gba,.nds"
          icon="cube"
          file={file}
          disabled={running}
          onChange={takeFile}
        />

        <Select
          label={t("platform")}
          value={platform}
          options={[
            { value: "gba", label: "GBA" },
            { value: "nds", label: "NDS" },
          ]}
          disabled={running}
          onChange={(v) => setPlatform(v as "gba" | "nds")}
        />

        <Field label={t("seed")} hint={t("seedHint")}>
          <Input
            placeholder={t("seedPlaceholder")}
            value={seed}
            disabled={running}
            onChange={(e) => setSeed(e.currentTarget.value)}
          />
        </Field>
      </div>
    </Modal>
  )
}
