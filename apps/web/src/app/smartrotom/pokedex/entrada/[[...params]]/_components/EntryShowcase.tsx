"use client"

import { lazy, Suspense, useEffect, useMemo, useState, type CSSProperties } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useCrumbLabel } from "@/components/smartrotom/behavior/crumbLabels"
import type { Pokemon } from "@/types/Pokemon"
import { findVariant, modelVariantKey, preloadModelAssets } from "@boffmedia/tools-pokemon/model-catalog"
import type { ModelViewerStatus } from "@boffmedia/tools-pokemon/model-viewer"
import { getForm, paletteLabel, PILL_STATUS, spriteVisibility } from "../../../dexUtils"
import { StatusPill, TypeChip } from "../../../_components/ui"
import { useElementSize } from "../../../_components/inicio/InicioPanel"
import { useModelPreference } from "../../../_hooks/useModelPreference"
import { useSpeciesModels } from "../../../_hooks/useSpeciesModels"
import { speciesLabel } from "../../../_utils/entryNames"
import { regionName } from "../../../_utils/generation"
import { modelAssetUrl } from "../../../_utils/modelCatalog"
import { knowledgeLevel, reveals } from "../../../_utils/knowledge"
import { accentForUi, resolveAccent } from "../../../_utils/typeAccent"
import { compareHref, slotParam } from "../../../comparar/_utils/compare"
import { caption, isBattleOnly, palShort, paletteGroup } from "../_utils/variants"
import { EntryActions } from "./EntryActions"
import { useEntryVariant, type PaletteInfo } from "./EntryVariantContext"
import { GenderRow, sameTile, uniquePalettes, usePkCompact, usePkShort, VariantArt, VariantTray, type TrayItem } from "./VariantTray"

// EntryModel pulls in the viewer (three.js): keep it out of the entry's main chunk.
const loadEntryModel = () => import("./EntryModel")
const EntryModel = lazy(() => loadEntryModel().then((module) => ({ default: module.EntryModel })))

// Every Pixelmon sprite is 96 px square.
const SPRITE = 96
// Each side of the stage keeps this much clear of art: the Sprite | 3D switch lives in the left one.
const GUTTER = 64

/**
 * The showcase: identity, a stage of fixed size (sprite or 3D), Seguir and Compartir, and the
 * variant tray. It never scrolls and nothing in it changes size when the player switches Sexo,
 * Paleta or Forma: the stage is the only flexible row, and the art box inside it depends on the
 * stage alone.
 */
function safeDecode(segment: string): string {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

export function EntryShowcase({ pokemon, formIndex, formName }: { pokemon: Pokemon; formIndex: number; formName: string }) {
  const t = useTranslations("pokedex")
  const compact = usePkCompact()
  const short = usePkShort()
  const { getPokemonStatus } = usePokedexData()
  const { palettes, gender, palette, sprite, select } = useEntryVariant()
  const form = pokemon.forms[formIndex] ?? pokemon.forms[0]

  const status = getPokemonStatus(pokemon.dex, formName)
  const level = knowledgeLevel(status)
  const isVisible = reveals(level, "name")
  // Form and palette names are a sighting's art; an unseen one never names them.
  const namesShown = reveals(level, "variants")
  const dexLabel = String(pokemon.dex).padStart(4, "0")
  const displayName = isVisible ? speciesLabel(t, pokemon.name) : "???"
  // The breadcrumb names the entry as the heading does; an unseen one keeps its number, never its name.
  const dexSegment = useParams<{ params?: string[] }>().params?.[0]
  useCrumbLabel(dexSegment ? safeDecode(dexSegment) : undefined, isVisible ? displayName : `#${dexLabel}`)
  const types = ((form?.types ?? pokemon.forms[0]?.types ?? []) as (string | null | undefined)[]).filter((x): x is string => Boolean(x))
  const accent = resolveAccent(types)
  const generation = Number(pokemon.generation) || 0
  const region = generation > 0 ? regionName(t, generation) : null

  // ---- Stage and 3D ---------------------------------------------------------------------------
  const [stageRef, stage] = useElementSize<HTMLDivElement>()
  const scale = stage ? Math.max(1, Math.floor(Math.min(stage.w - 2 * GUTTER, stage.h) / SPRITE)) : 1
  const art = SPRITE * scale

  const [showModel, setShowModel] = useModelPreference()
  const [unsupported, setUnsupported] = useState(false)
  // Same rule as the sprite: 3D is offered exactly when the sprite would be revealed.
  const revealed = spriteVisibility(status, { hide: true }) === "revealed"
  const models = useSpeciesModels(pokemon.dex, revealed)
  const variant = models.shard ? findVariant(models.shard, { form: formName, gender, palette }) : null
  const canToggle = revealed && models.status === "ready"
  const variantKey = variant ? modelVariantKey(variant, pokemon.dex) : null
  // A variant that failed to load falls back to the sprite; another variant gets a fresh try.
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const failed = variantKey !== null && failedKey === variantKey
  const displayModel = showModel && canToggle && variant !== null && !unsupported && !failed
  const [modelStatus, setModelStatus] = useState<ModelViewerStatus>("loading")
  const modelReady = displayModel && modelStatus === "ready"
  const modelPending = displayModel && !modelReady
  const [controlsTarget, setControlsTarget] = useState<HTMLDivElement | null>(null)
  const modelProblem = showModel && canToggle && (unsupported || failed)

  // Warm the viewer chunk once a model is on offer. Idle-time only, so it never competes with the entry.
  useEffect(() => {
    if (!canToggle) return
    const idle =
      typeof window.requestIdleCallback === "function"
        ? window.requestIdleCallback(() => void loadEntryModel(), { timeout: 3000 })
        : window.setTimeout(() => void loadEntryModel(), 1500)
    return () => {
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle as number)
      else window.clearTimeout(idle as number)
    }
  }, [canToggle])

  const preload = () => {
    if (variant && !displayModel) {
      void loadEntryModel()
      preloadModelAssets(variant, modelAssetUrl)
    }
  }
  const formLabel = getForm(formName, t) || t("hero.baseForm")

  // ---- Tray data ------------------------------------------------------------------------------
  const currentGender = palettes.find((entry) => entry.gender === gender) ?? palettes[0]
  const tiles = useMemo(() => uniquePalettes(currentGender), [currentGender])
  const selectedTile: PaletteInfo = { name: palette, sprite }
  const paletteSlot = Math.max(0, ...palettes.map((entry) => uniquePalettes(entry).length))
  const noArt = (tile: PaletteInfo) => tile.name !== "none" && !tile.sprite
  const stageArt = { form: formName, palette, resource: sprite, noArt: noArt(selectedTile), directUrl: !sprite && palette === "none" ? form?.spriteUrl : undefined }

  const hidden = t("knowledge.hiddenName")
  const formItems: TrayItem[] = pokemon.forms.map((f, idx) => {
    const name = f.name || "base"
    // Each form is judged by its own sighting: another form of a seen species can still be unknown.
    const formKnown = reveals(knowledgeLevel(getPokemonStatus(pokemon.dex, name)), "variants")
    return {
      key: name,
      label: formKnown ? getForm(name, t) || t("hero.baseForm") : hidden,
      art: { form: name, palette: "none", directUrl: f.spriteUrl },
      battleOnly: formKnown && isBattleOnly(f.tags),
      href: `/smartrotom/pokedex/entrada/${pokemon.dex}/${idx + 1}`,
    }
  })
  const paletteItems: TrayItem[] = tiles.map((tile) => ({
    key: `${tile.name}|${tile.sprite ?? ""}`,
    label: namesShown ? paletteLabel(t, tile.name) : hidden,
    short: namesShown ? palShort(tile.name) : undefined,
    art: { form: formName, palette: tile.name, resource: tile.sprite, noArt: noArt(tile), directUrl: !tile.sprite && tile.name === "none" ? form?.spriteUrl : undefined },
    group: paletteGroup(tile.name),
  }))
  const paletteIndex = Math.max(0, tiles.findIndex((tile) => sameTile(tile, selectedTile)))

  const genderLabel = (value: string) =>
    !namesShown ? hidden : value === "MALE" ? t("hero.genderMale") : value === "FEMALE" ? t("hero.genderFemale") : value.charAt(0) + value.slice(1).toLowerCase()
  // Keep the palette across genders when the new gender has it, taking that gender's own sprite.
  const pickGender = (value: string) => {
    const next = palettes.find((entry) => entry.gender === value)
    if (!next) return
    const match = next.palettes.find((p) => p.name === palette) ?? next.palettes.find((p) => p.name === "none") ?? next.palettes[0]
    select({ gender: next.gender, palette: match?.name ?? "none", sprite: match?.sprite })
  }
  // Hembra «looks the same» when it has no sprite of its own for this palette, or the same one as the male's.
  const male = palettes.find((entry) => entry.gender === "MALE")
  const sameAsMale =
    gender === "FEMALE" && (!sprite || male?.palettes.some((p) => p.name === palette && (p.sprite ?? "") === (sprite ?? "")) === true)

  const showForms = pokemon.forms.length > 1
  const showPalettes = paletteSlot > 1 && namesShown
  const showGender = palettes.length > 1
  // A form with no gender choice keeps the row (disabled) when another form of the species has one, so the stage never moves.
  const reserveGender = !showGender && pokemon.forms.some((f) => ((f.genderProperties as unknown[] | undefined)?.length ?? 0) > 1)

  const tr = (c: ReturnType<typeof caption>) => t(c.key, c.values)
  const selectedForm = formItems[formIndex]
  const formCaption = tr(caption("form", selectedForm?.label ?? formLabel, { battleOnly: selectedForm?.battleOnly }))
  const paletteCaption = tr(caption("palette", paletteItems[paletteIndex]?.label ?? (namesShown ? paletteLabel(t, palette) : hidden), { noArt: namesShown && noArt(selectedTile) }))
  const genderCaption = tr(caption("gender", genderLabel(gender), { sameAsMale: namesShown && sameAsMale }))

  return (
    <div
      className={`flex h-full min-h-0 min-w-0 flex-col overflow-y-auto overflow-x-hidden ${short ? "gap-1.5 p-2" : "gap-2.5 p-3.5 pk-compact:gap-2 pk-compact:p-2.5"}`}
      style={{ "--pk-ac": accent.primary, "--pk-ac-ui": accentForUi(accent.primary) } as CSSProperties}
      data-showcase=""
    >
      <div className="flex min-w-0 flex-none flex-col gap-1 pk-compact:gap-0.5">
        {!short && <p className="m-0 h-4 truncate font-pk-mono text-[12px] leading-4 text-pk-tx-3">{region ?? ""}</p>}
        <div className="flex min-w-0 items-baseline gap-2.5">
          <span className="flex-none font-pc-display text-[34px] font-bold leading-none pk-compact:text-[26px]" style={{ color: `var(--pk-look-num, ${accentForUi(accent.primary)})` }}>
            {dexLabel}
          </span>
          <h1 className="m-0 min-w-0 flex-1 truncate font-pc-display text-[26px] font-bold leading-[1.25] text-pk-tx-1 pk-compact:text-[20px]" title={displayName}>
            {displayName}
          </h1>
        </div>
        <div className="flex h-8 min-w-0 items-center gap-x-2 overflow-hidden">
          {isVisible &&
            types.map((type) => (
              <Link
                key={type}
                href={`/smartrotom/pokedex/tipos?tipos=${type}`}
                aria-label={t("showcase.typeLink", { type: t(`type_${type}`) })}
                className="inline-flex h-8 flex-none items-center rounded-[5px] hover:brightness-125"
              >
                <TypeChip type={type} size={compact ? "sm" : "md"} />
              </Link>
            ))}
          <StatusPill status={PILL_STATUS[status]} size={compact ? "md" : "lg"} />
        </div>
      </div>

      <div
        ref={stageRef}
        data-stage=""
        className="pk-brk relative isolate min-h-[84px] min-w-0 flex-1 basis-0 overflow-hidden rounded-[8px] border border-pk-ln-1"
        style={{ backgroundColor: `color-mix(in srgb, ${accent.primary} 14%, #0e0c0b)` }}
      >
        <div aria-hidden="true" className="pk-radar" />
        <div
          data-art=""
          aria-hidden={modelReady}
          className={`absolute left-1/2 top-1/2 z-[1] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center transition-opacity duration-300 ease-out motion-reduce:transition-none ${modelReady ? "opacity-0" : "opacity-100"}`}
          style={{ width: art, height: art }}
        >
          <VariantArt dex={pokemon.dex} art={stageArt} size={art} />
        </div>
        {displayModel && variant && (
          <Suspense fallback={null}>
            <div className="absolute inset-0 z-[2]">
              <EntryModel
                entry={variant}
                name={formName === "base" ? pokemon.name : `${pokemon.name} (${formLabel})`}
                controlsTarget={controlsTarget}
                onUnsupported={() => setUnsupported(true)}
                onStatus={(next) => {
                  setModelStatus(next)
                  if (next === "error" && variantKey) setFailedKey(variantKey)
                }}
              />
            </div>
          </Suspense>
        )}
        {canToggle && (
          <div role="group" aria-label={t("showcase.viewLabel")} aria-busy={modelPending} className="absolute bottom-2 left-2 z-[3] flex w-14 flex-col overflow-hidden rounded-[7px] border border-pk-ln-2 bg-pk-gr-1/90">
            <button
              type="button"
              aria-pressed={!displayModel}
              onClick={() => setShowModel(false)}
              className={`inline-flex h-8 items-center justify-center text-[12px] font-semibold ${!displayModel ? "bg-pk-gr-3 text-pk-tx-1 shadow-[inset_0_0_0_2px_rgb(var(--pk-p-400))]" : "text-pk-tx-2 hover:bg-pk-gr-2"}`}
            >
              {t("showcase.sprite")}
            </button>
            <button
              type="button"
              aria-pressed={displayModel}
              disabled={variant === null || unsupported || failed}
              title={unsupported ? t("hero.modelUnsupported") : failed ? t("hero.modelUnavailable") : variant === null ? t("hero.modelNoVariant") : undefined}
              onPointerEnter={preload}
              onFocus={preload}
              onTouchStart={preload}
              onClick={() => {
                if (!displayModel) setModelStatus("loading")
                setShowModel(true)
              }}
              className={`relative inline-flex h-8 items-center justify-center text-[12px] font-semibold disabled:opacity-60 ${displayModel ? "bg-pk-gr-3 text-pk-tx-1 shadow-[inset_0_0_0_2px_rgb(var(--pk-p-400))]" : "text-pk-tx-2 hover:bg-pk-gr-2"}`}
            >
              {/* unslop-anything-ignore status-dot (loading spinner for the lazy 3D model, a real pending state; absolute so the label never shifts) */}
              {modelPending && <span aria-hidden="true" className="pk-spin absolute left-1.5 h-3 w-3 rounded-full border border-current border-t-transparent" />}
              {t("showcase.model")}
            </button>
          </div>
        )}
        {modelProblem && (
          <p role="status" className="absolute left-2 top-2 z-[3] m-0 rounded-[6px] bg-pk-gr-1/90 px-2 py-1 text-[12px] leading-4 text-pk-tx-2">
            {unsupported ? t("hero.modelUnsupported") : t("showcase.modelUnavailable")}
          </p>
        )}
        <div ref={setControlsTarget} className="absolute bottom-2 right-2 z-[3] flex max-w-[55%] flex-wrap justify-end" />
      </div>

      <EntryActions dex={pokemon.dex} form={formName} shareName={isVisible ? displayName : `#${dexLabel}`} compareHref={compareHref(slotParam(pokemon.dex, formName), null)} />

      {showForms && (
        <VariantTray kind="form" dex={pokemon.dex} label={t("hero.forms")} items={formItems} slotCount={formItems.length} selected={formIndex} caption={formCaption} compact={compact} />
      )}
      {showPalettes && (
        <VariantTray
          kind="palette"
          dex={pokemon.dex}
          label={t("hero.palette")}
          items={paletteItems}
          slotCount={paletteSlot}
          selected={paletteIndex}
          onPick={(index) => {
            const tile = tiles[index]
            if (tile) select({ palette: tile.name, sprite: tile.sprite })
          }}
          caption={paletteCaption}
          compact={compact}
        />
      )}
      {reserveGender && (
        <GenderRow disabled dex={pokemon.dex} label={t("hero.genderLabel")} options={[{ value: "none", label: "—" }]} current="none" onPick={() => {}} caption={t("hero.genderNone")} />
      )}
      {showGender && (
        <GenderRow
          dex={pokemon.dex}
          label={t("hero.genderLabel")}
          options={palettes.map((entry) => ({ value: entry.gender, label: genderLabel(entry.gender) }))}
          current={currentGender?.gender ?? gender}
          onPick={pickGender}
          caption={genderCaption}
        />
      )}
    </div>
  )
}
