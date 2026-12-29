"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from "react-hook-form"
import { zodResolver } from "@/lib/forms/zod-resolver"
import { useTranslations } from "next-intl"
import {
  Button,
  CAPTION,
  Input,
  Modal,
  Select,
  Spinner,
  toast,
} from "@boffmedia/ui"
import { RandomizerSettings } from "@boffmedia/pack-schema"
import { cn } from "@/lib/utils"
import { RandomizerService } from "@/services/api/boffmedia/randomizerService"
import type { RandomizerPreset } from "@/services/api/boffmedia/randomizer.types"
import { AvFrame } from "../../_components/ui/av-frame"
import { AvAction, AvMoreMenu } from "../../_components/ui/av-kit"
import defaultSettings from "./default-settings"
import { QuickRandomizeModal } from "./QuickRandomizeModal"
import {
  RandomizerUiProvider,
  useRandomizerUi,
} from "./_components/RandomizerUiContext"
import { computeWarnings } from "./_components/validation"
import { CategoryRail } from "./_components/CategoryRail"
import { CategoryContent } from "./_components/CategoryContent"
import { SummaryPanel } from "./_components/Summary"
import { totalChanged } from "./_components/catalog-view"

/** Supported FVX games (flat list; scope for saved presets). */
const FVX_GAMES = [
  { value: "POKÉMON_RED", label: "Pokémon Red" },
  { value: "POKÉMON_BLUE", label: "Pokémon Blue" },
  { value: "POKÉMON_YELLOW", label: "Pokémon Yellow" },
  { value: "POKÉMON_GOLD", label: "Pokémon Gold" },
  { value: "POKÉMON_SILVER", label: "Pokémon Silver" },
  { value: "POKÉMON_CRYSTAL", label: "Pokémon Crystal" },
  { value: "POKÉMON_RUBY", label: "Pokémon Ruby" },
  { value: "POKÉMON_SAPPHIRE", label: "Pokémon Sapphire" },
  { value: "POKÉMON_EMERALD", label: "Pokémon Emerald" },
  { value: "POKÉMON_FIRERED", label: "Pokémon FireRed" },
  { value: "POKÉMON_LEAFGREEN", label: "Pokémon LeafGreen" },
]

/** A curated balanced full-random spread, mapped to real RandomizerSettings. */
const RANDOMIZE_ALL: Partial<RandomizerSettings> = {
  startersMod: "COMPLETELY_RANDOM",
  startersNoLegendaries: true,
  speciesTypesMod: "COMPLETELY_RANDOM",
  abilitiesMod: "RANDOMIZE",
  banNegativeAbilities: true,
  evolutionsMod: "RANDOM",
  evosSimilarStrength: true,
  movesetsMod: "RANDOM_PREFER_SAME_TYPE",
  blockBrokenMovesetMoves: true,
  trainersMod: "DISTRIBUTED",
  trainersUsePokemonOfSimilarStrength: true,
  trainersBlockLegendaries: true,
  randomizeWildPokemon: true,
  similarStrengthEncounters: true,
  tmsMod: "RANDOM",
  tmsHmsCompatibilityMod: "RANDOM_PREFER_TYPE",
  moveTutorMovesMod: "RANDOM",
  staticPokemonMod: "SIMILAR_STRENGTH",
  fieldItemsMod: "RANDOM",
}

/* -------------------------------------------------------------------------- */
/* Header actions                                                              */
/* -------------------------------------------------------------------------- */

function EditorActions({
  presets,
  onQuickApply,
  onRandomizeAll,
}: {
  presets: RandomizerPreset[]
  onQuickApply: (id: string) => void
  onRandomizeAll: () => void
}) {
  const t = useTranslations("randomizer")
  const ui = useRandomizerUi()
  const compact = ui.density === "compact"

  return (
    <>
      <Select
        aria-label={t("chrome.quickApply")}
        className="w-[13rem] max-md:w-[10.5rem]"
        value=""
        onChange={onQuickApply}
        options={[
          { value: "", label: t("chrome.quickApply") },
          ...presets.map((p) => ({ value: p.id, label: p.name })),
        ]}
      />
      <Button icon="sliders" onClick={() => ui.setSummaryOpen(!ui.summaryOpen)}>
        {t("chrome.summary")}
      </Button>
      <AvMoreMenu
        items={[
          { label: t("chrome.randomizeAll"), icon: "sparkles", onSelect: onRandomizeAll },
          {
            label: compact ? t("chrome.showDescriptions") : t("chrome.hideDescriptions"),
            icon: "list",
            onSelect: () => ui.setDensity(compact ? "comfortable" : "compact"),
          },
          { label: t("chrome.resetAll"), icon: "undo", danger: true, onSelect: ui.resetAll },
        ]}
      />
    </>
  )
}

/* -------------------------------------------------------------------------- */
/* Keyboard shortcuts (inside the provider so it can reach ui)                 */
/* -------------------------------------------------------------------------- */

function KeyboardShortcuts() {
  const ui = useRandomizerUi()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? "").toLowerCase()
      if (e.key === "/" && tag !== "input" && tag !== "select" && tag !== "textarea") {
        e.preventDefault()
        document.querySelector<HTMLInputElement>("#rz-search-box input")?.focus()
      } else if (e.key === "Escape") {
        if (ui.query) ui.setQuery("")
        else if (ui.summaryOpen) ui.setSummaryOpen(false)
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [ui])
  return null
}

/* -------------------------------------------------------------------------- */
/* Editor shell (inside FormProvider)                                         */
/* -------------------------------------------------------------------------- */

function EditorShell({ frame, presets, onPresetSaved }: EditorProps) {
  const t = useTranslations("randomizer")
  const form = useFormContext<RandomizerSettings>()
  const values = (useWatch({ control: form.control }) as Record<string, unknown>) ?? {}
  const warnings = useMemo(() => computeWarnings(values, t), [values, t])

  const [selectedGame, setSelectedGame] = useState("")
  const [seed, setSeed] = useState("")
  const [saveOpen, setSaveOpen] = useState(false)
  const [presetName, setPresetName] = useState("")
  const [presetDescription, setPresetDescription] = useState("")
  const [saving, setSaving] = useState(false)
  const [savedPreset, setSavedPreset] = useState<RandomizerPreset | null>(null)
  const [runPreset, setRunPreset] = useState<RandomizerPreset | null>(null)

  const applyPreset = useCallback(
    async (id: string) => {
      if (!id) return
      const res = await RandomizerService.getPreset(id)
      if (res.success && res.data?.settingsJson) {
        form.reset(res.data.settingsJson as never)
        setSavedPreset(res.data)
        toast({ tone: "ok", title: t("chrome.presetApplied", { name: res.data.name }) })
      } else {
        toast({ tone: "bad", title: t("chrome.errorLoadingPresets") })
      }
    },
    [form, t],
  )

  const randomizeAll = useCallback(() => {
    form.reset({ ...(defaultSettings as RandomizerSettings), ...RANDOMIZE_ALL } as never)
    setSavedPreset(null)
    toast({ tone: "ok", title: t("chrome.randomizeAllDone") })
  }, [form, t])

  const openSave = useCallback(() => setSaveOpen(true), [])

  const confirmSave = useCallback(async () => {
    if (!presetName.trim()) {
      toast({ tone: "bad", title: t("chrome.validationError"), msg: t("chrome.namePlaceholder") })
      return
    }
    setSaving(true)
    try {
      const res = await RandomizerService.createPreset({
        name: presetName.trim(),
        description: presetDescription.trim() || undefined,
        gameScope: selectedGame || undefined,
        settingsJson: form.getValues(),
      })
      if (res.success) {
        toast({ tone: "ok", title: t("chrome.presetSaved") })
        setSaveOpen(false)
        setPresetName("")
        setPresetDescription("")
        if (res.data) setSavedPreset(res.data)
        onPresetSaved()
      } else {
        toast({ tone: "bad", title: t("chrome.saveError"), msg: res.userMessage })
      }
    } finally {
      setSaving(false)
    }
  }, [presetName, presetDescription, selectedGame, form, t, onPresetSaved])

  const openRun = useCallback(() => {
    if (savedPreset) {
      setRunPreset(savedPreset)
    } else {
      toast({ tone: "info", title: t("chrome.saveBeforeRun") })
      setSaveOpen(true)
    }
  }, [savedPreset, t])

  return (
    <RandomizerUiProvider deps={{ warnings }}>
      <KeyboardShortcuts />

      <AvFrame
        {...frame}
        flush
        meta={
          <>
            {savedPreset && <span>{savedPreset.name}</span>}
            <span>{t("chrome.settingsChanged", { count: totalChanged(values) })}</span>
          </>
        }
        actions={<EditorActions presets={presets} onQuickApply={applyPreset} onRandomizeAll={randomizeAll} />}
        side={<SummaryPanel />}
        bodyClassName="max-lg:flex-col"
        footer={
          <>
            <label htmlFor="rz-seed" className="font-body text-14 text-txt-muted">
              {t("chrome.seed")}
            </label>
            <span className="flex items-center gap-1.5">
              <Input
                id="rz-seed"
                className="w-[11rem] font-mono"
                placeholder={t("chrome.seedPlaceholder")}
                value={seed}
                onChange={(e) => setSeed(e.currentTarget.value)}
              />
              <AvAction
                name="dice"
                aria-label={t("chrome.rollSeed")}
                onClick={() => setSeed(String(Math.floor(Math.random() * 9e9)))}
              />
            </span>
            <span className="ml-auto flex items-center gap-2">
              <Button onClick={openSave}>{t("chrome.savePreset")}</Button>
              <Button variant="pri" icon="play" onClick={openRun}>
                {t("chrome.run")}
              </Button>
            </span>
          </>
        }
      >
        <CategoryRail />
        <div className="bm-scroll min-h-0 min-w-0 flex-1 overflow-y-auto px-7 py-5 max-md:px-4">
          <CategoryContent />
        </div>
      </AvFrame>

      <Modal
        open={saveOpen}
        onClose={() => setSaveOpen(false)}
        title={t("chrome.savePreset")}
        footer={
          <>
            <Button variant="pri" className="flex-1" onClick={confirmSave} disabled={saving}>
              {saving && <Spinner size={16} />}
              {t("chrome.save")}
            </Button>
            <Button variant="ghost" onClick={() => setSaveOpen(false)} disabled={saving}>
              {t("chrome.cancel")}
            </Button>
          </>
        }
      >
        <div className="grid gap-3.5">
          <p className="font-body text-14 text-txt-muted">
            {t("chrome.settingsChanged", { count: totalChanged(values) })}
          </p>
          <label className="grid gap-1.5">
            <span className={cn(CAPTION, "text-txt-muted")}>
              {t("chrome.presetNameLabel")}
            </span>
            <Input
              placeholder={t("chrome.namePlaceholder")}
              value={presetName}
              onChange={(e) => setPresetName(e.currentTarget.value)}
            />
          </label>
          <label className="grid gap-1.5">
            <span className={cn(CAPTION, "text-txt-muted")}>
              {t("chrome.presetDescLabel")}
            </span>
            <Input
              placeholder={t("chrome.descriptionPlaceholder")}
              value={presetDescription}
              onChange={(e) => setPresetDescription(e.currentTarget.value)}
            />
          </label>
          <label className="grid gap-1.5">
            <span className={cn(CAPTION, "text-txt-muted")}>
              {t("chrome.gameScope")}
            </span>
            <Select
              value={selectedGame}
              onChange={setSelectedGame}
              options={[{ value: "", label: t("chrome.allGames") }, ...FVX_GAMES]}
            />
          </label>
        </div>
      </Modal>

      {runPreset && <QuickRandomizeModal preset={runPreset} initialSeed={seed} onClose={() => setRunPreset(null)} />}
    </RandomizerUiProvider>
  )
}

/* -------------------------------------------------------------------------- */
/* Public entry                                                               */
/* -------------------------------------------------------------------------- */

interface EditorProps {
  /** Title and tabs of the section, shared by its three views. */
  frame: Pick<React.ComponentProps<typeof AvFrame>, "title" | "tabs">
  presets: RandomizerPreset[]
  onPresetSaved: () => void
}

export function RandomizerEditor({ initialSettings, ...shell }: EditorProps & { initialSettings?: RandomizerSettings }) {
  const form = useForm<RandomizerSettings>({
    resolver: zodResolver(RandomizerSettings as any) as any,
    defaultValues: (initialSettings ?? defaultSettings) as never,
    mode: "onBlur",
  })

  return (
    <FormProvider {...form}>
      <EditorShell {...shell} />
    </FormProvider>
  )
}
