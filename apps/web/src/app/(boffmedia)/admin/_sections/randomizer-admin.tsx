"use client"

import { useCallback, useEffect, useState } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Button, ConfirmDialog, Empty, LoadingState, SearchInput, Table, Tabs, toast } from "@boffmedia/ui"
import { AvFrame, AvToolbar } from "../_components/ui/av-frame"
import { AvAction, AvCell, AvMoreMenu, AvRowActions, formatAdminDate } from "../_components/ui/av-kit"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import type { RandomizerPreset, RandomizerRom } from "@/services/api/boffmedia/randomizer.types"
import { RandomizerEditor } from "./randomizer/randomizer-editor"
import { QuickRandomizeModal } from "./randomizer/QuickRandomizeModal"
import { totalChanged } from "./randomizer/_components/catalog-view"
import { RomsView } from "./randomizer/roms/RomsView"

/** The stored presets: load one in the editor, run it, export it or delete it. */
function PresetsView({
  frame,
  presets,
  onReload,
  onLoad,
  onNew,
}: {
  /** Title and tabs of the section, shared by its three views. */
  frame: Pick<React.ComponentProps<typeof AvFrame>, "title" | "tabs">
  /** `null` while loading. */
  presets: RandomizerPreset[] | null
  onReload: () => Promise<void>
  onLoad: (preset: RandomizerPreset) => void
  onNew: () => void
}) {
  const t = useTranslations("randomizer")
  const [searchTerm, setSearchTerm] = useState("")
  const [deleting, setDeleting] = useState<string | null>(null)
  const [presetToDelete, setPresetToDelete] = useState<RandomizerPreset | null>(null)
  const [randomizing, setRandomizing] = useState<RandomizerPreset | null>(null)

  const pickImport = () => {
    const input = document.createElement("input")
    input.type = "file"
    input.accept = ".rnqs"
    input.onchange = () => {
      const file = input.files?.[0]
      if (file) void handleImport(file)
    }
    input.click()
  }

  const handleImport = async (file: File) => {
    try {
      const res = await RandomizerService.importRnqs(file)
      if (res.success) {
        toast({ tone: "ok", title: t("chrome.presetImported") })
        await onReload()
      } else {
        toast({ tone: "bad", title: t("chrome.importError"), msg: res.userMessage })
      }
    } catch (err) {
      toast({ tone: "bad", title: t("chrome.importError"), msg: String(err) })
    }
  }

  const handleExport = async (preset: RandomizerPreset) => {
    try {
      const blob = await RandomizerService.exportRnqs(preset.id)
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = `${preset.name}.rnqs`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch (err) {
      toast({ tone: "bad", title: t("chrome.exportError"), msg: String(err) })
    }
  }

  const handleDelete = async (id: string) => {
    setPresetToDelete(null)
    setDeleting(id)
    try {
      const res = await RandomizerService.deletePreset(id)
      if (res.success) {
        toast({ tone: "ok", title: t("chrome.presetDeleted") })
        await onReload()
      } else {
        toast({ tone: "bad", title: t("chrome.deleteError"), msg: res.userMessage })
      }
    } finally {
      setDeleting(null)
    }
  }

  const filtered = presets?.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.description?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || []

  return (
    <AvFrame
      {...frame}
      meta={t("chrome.presetsLead")}
      actions={
        <>
          <AvAction name="refresh" aria-label={t("chrome.refresh")} onClick={() => void onReload()} />
          <AvAction name="upload" aria-label={t("chrome.importRnqs")} onClick={pickImport} />
          <Button variant="pri" icon="plus" onClick={onNew}>
            {t("chrome.newPreset")}
          </Button>
        </>
      }
    >
      <AvToolbar>
        <SearchInput
          value={searchTerm}
          onChange={setSearchTerm}
          placeholder={t("chrome.searchPresets")}
          className="min-w-[12.5rem] max-w-[23.75rem] flex-1"
        />
      </AvToolbar>

      {!presets ? (
        <LoadingState size="panel" title={t("chrome.loadingPresets")} />
      ) : filtered.length === 0 ? (
        <Empty size="panel" title={t("chrome.noPresets")} description={t("chrome.noPresetsDesc")} icon="puzzle" />
      ) : (
        <Table
          dense
          foldBelow="lg"
          rowKey={(row) => String(row.id)}
          columns={[
            { key: "preset", label: t("chrome.colPreset"), width: "46%", className: "max-w-0", fold: "title" },
            { key: "settings", label: t("chrome.colChanges"), className: "whitespace-nowrap", fold: "meta" },
            { key: "updated", label: t("chrome.colUpdated"), className: "whitespace-nowrap", fold: "meta" },
            { key: "actions", label: t("chrome.colActions"), srOnly: true, align: "right", fold: "value" },
          ]}
          rows={filtered.map((preset) => ({
            id: preset.id,
            preset: <AvCell icon="dice" title={preset.name} sub={preset.description} />,
            settings: t("chrome.nSettings", {
              count: totalChanged(preset.settingsJson as unknown as Record<string, unknown>),
            }),
            updated: formatAdminDate(preset.updatedAt),
            actions: (
              <AvRowActions>
                <Button size="sm" className="mr-1.5" onClick={() => onLoad(preset)}>
                  {t("chrome.load")}
                </Button>
                <AvMoreMenu
                  items={[
                    { label: t("quick.title"), icon: "play", onSelect: () => setRandomizing(preset) },
                    { label: t("chrome.exportRnqs"), icon: "download", onSelect: () => void handleExport(preset) },
                    {
                      label: t("chrome.delete"),
                      icon: "trash",
                      danger: true,
                      disabled: deleting === preset.id,
                      onSelect: () => setPresetToDelete(preset),
                    },
                  ]}
                />
              </AvRowActions>
            ),
          }))}
        />
      )}

      {randomizing && (
        <QuickRandomizeModal
          preset={randomizing}
          onClose={() => setRandomizing(null)}
        />
      )}

      <ConfirmDialog
        open={presetToDelete !== null}
        title={t("chrome.deleteConfirmTitle")}
        body={t("chrome.deleteConfirmMsg", { name: presetToDelete?.name ?? "" })}
        tone="bad"
        onClose={() => setPresetToDelete(null)}
        onConfirm={() => presetToDelete && handleDelete(presetToDelete.id)}
      />
    </AvFrame>
  )
}

/**
 * Main section: routes between Presets, Editor, and ROMs based on ?view=
 */
export function RandomizerAdmin() {
  const t = useTranslations("randomizer")
  const searchParams = useSearchParams()
  const router = useRouter()
  const [presets, setPresets] = useState<RandomizerPreset[] | null>(null)
  const [roms, setRoms] = useState<RandomizerRom[] | null>(null)
  const [presetToLoad, setPresetToLoad] = useState<RandomizerPreset | null>(null)

  const view = searchParams.get("view") ?? "presets"

  const loadPresets = useCallback(async () => {
    try {
      const res = await RandomizerService.listPresets()
      setPresets(res.success ? res.data || [] : [])
    } catch (err) {
      toast({ tone: "bad", title: t("chrome.errorLoadingPresets"), msg: String(err) })
      setPresets([])
    }
  }, [t])

  const loadRoms = useCallback(async () => {
    try {
      const res = await RandomizerService.listRoms()
      setRoms(res.success ? res.data || [] : [])
    } catch (err) {
      toast({ tone: "bad", title: t("events.romsLoadError"), msg: String(err) })
      setRoms([])
    }
  }, [t])

  useEffect(() => {
    void loadPresets()
    void loadRoms()
  }, [loadPresets, loadRoms])

  const handleViewChange = (newView: string) => {
    const params = new URLSearchParams(searchParams.toString())
    params.set("view", newView)
    router.replace(`?${params.toString()}`, { scroll: false })
  }

  const handleLoadPreset = (preset: RandomizerPreset) => {
    setPresetToLoad(preset)
    handleViewChange("editor")
    toast({ tone: "ok", title: t("chrome.presetApplied", { name: preset.name }) })
  }

  const frame = {
    title: t("title"),
    tabs: (
      <Tabs
        value={view}
        onChange={handleViewChange}
        tabs={[
          { value: "presets", label: t("chrome.presets"), count: presets?.length },
          { value: "editor", label: t("chrome.editor") },
          { value: "roms", label: t("chrome.roms"), count: roms?.length },
        ]}
      />
    ),
  }

  if (view === "editor") {
    return (
      <RandomizerEditor
        key={presetToLoad?.id ?? "blank"}
        frame={frame}
        initialSettings={presetToLoad?.settingsJson}
        presets={presets ?? []}
        onPresetSaved={() => void loadPresets()}
      />
    )
  }
  if (view === "roms") return <RomsView frame={frame} roms={roms} onReload={loadRoms} />
  return (
    <PresetsView
      frame={frame}
      presets={presets}
      onReload={loadPresets}
      onLoad={handleLoadPreset}
      onNew={() => {
        setPresetToLoad(null)
        handleViewChange("editor")
      }}
    />
  )
}
