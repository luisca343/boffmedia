"use client"

import Link from "next/link"
import { lazy, Suspense, useEffect, useState } from "react"
import { useModelPreference } from "../../../_hooks/useModelPreference"
import type { Pokemon } from "@/types/Pokemon"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useTranslations } from "next-intl"
import { PokemonSprite } from "../../../_components/PokemonSprite"
import { TypeChip } from "../../../_components/ui"
import { getForm, spriteVisibility } from "../../../dexUtils"
import { TYPE_COLORS } from "../../../_utils/typeColors"
import { heroPill, heroPillActive } from "../../../_utils/heroPill"
import { findVariant, modelVariantKey, preloadModelAssets } from "@boffmedia/tools-pokemon/model-catalog"
import type { ModelViewerStatus } from "@boffmedia/tools-pokemon/model-viewer"
import { staticAssetUrl } from "@/lib/assets"
import { useSpeciesModels } from "../../../_hooks/useSpeciesModels"
import { useEntryVariant } from "./EntryVariantContext"

// EntryModel pulls in the viewer (three.js): keep it out of the entry's main chunk.
const loadEntryModel = () => import("./EntryModel")
const EntryModel = lazy(() => loadEntryModel().then((module) => ({ default: module.EntryModel })))

export function EntryHero({ pokemon, formIndex, formName }: { pokemon: Pokemon; formIndex: number; formName: string }) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const { gender, palette, sprite } = useEntryVariant()
  // Sticky for the tab session: switching form or Pokémon keeps the 3D view open.
  const [showModel, setShowModel] = useModelPreference()
  const [unsupported, setUnsupported] = useState(false)
  // Same rule as the sprite: 3D is offered exactly when the sprite would be revealed.
  const revealed = spriteVisibility(getPokemonStatus(pokemon.dex, formName), { hide: true }) === "revealed"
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
  // Slot in the toolbar row where EntryModel portals its clip controls.
  const [controlsTarget, setControlsTarget] = useState<HTMLDivElement | null>(null)

  // Warm the viewer chunk (three.js) once a model is on offer, so the first toggle is not a
  // cold download. Idle-time only: it never competes with the entry's own loading.
  useEffect(() => {
    if (!canToggle) return
    const idle = typeof window.requestIdleCallback === "function"
      ? window.requestIdleCallback(() => void loadEntryModel(), { timeout: 3000 })
      : window.setTimeout(() => void loadEntryModel(), 1500)
    return () => {
      if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle)
      else window.clearTimeout(idle)
    }
  }, [canToggle])

  // Intent to open 3D (hover/focus/touch): fetch this variant's files ahead of the click.
  const preload = () => {
    if (variant && !displayModel) {
      void loadEntryModel()
      preloadModelAssets(variant, staticAssetUrl)
    }
  }
  const types = (pokemon.forms[formIndex].types || pokemon.forms[0].types) as string[]
  const rank = pokemon.forms[formIndex].rank || pokemon.forms[0].rank
  const type1 = types?.[0]
  const formLabel = getForm(formName, t) || t("hero.baseForm")
  const glow = type1 && TYPE_COLORS[type1] ? `${TYPE_COLORS[type1]}2e` : "rgba(255,255,255,.05)"

  return (
    <div
      className="rounded-pk-xl border border-white/[0.06] p-[24px_22px] flex flex-col gap-[1.125rem]"
      style={{ background: `radial-gradient(220px 200px at 50% 30%, ${glow}, transparent 70%), linear-gradient(180deg, rgba(255,255,255,.03), rgba(255,255,255,0))` }}
    >
      {/* Design .entry-hero-portrait: a fixed 300px box. Sprite and model are stacked layers inside
          it, so switching never changes the card's height. The sprite stays mounted and only fades
          out once the model has drawn, which makes "show sprite" instant. */}
      <div className="relative h-[18.75rem]">
        <div
          aria-hidden={modelReady}
          className={`absolute inset-0 grid place-items-center transition-opacity duration-300 ease-out ${modelReady ? "opacity-0" : "opacity-100"}`}
        >
          <div className="absolute w-[15rem] h-[1.5rem] bottom-[1.125rem] bg-[radial-gradient(120px_12px_at_50%_50%,rgba(0,0,0,.5),transparent_70%)] blur-[2px]" />
          <PokemonSprite
            id={pokemon.dex}
            form={formName}
            palette={palette}
            resource={sprite}
            width={260}
            height={260}
            pixelated={true}
            showStatus={false}
            hide={true}
            className="relative max-w-[16.25rem] max-h-[16.25rem] drop-shadow-[0_16px_28px_rgba(0,0,0,0.5)]"
            url={!sprite && palette === "none" ? pokemon.forms[formIndex].spriteUrl : undefined}
          />
        </div>
        {displayModel && variant && (
          <Suspense fallback={null}>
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
          </Suspense>
        )}
        <div className="pointer-events-none absolute top-0 left-0 right-0 flex justify-between px-1.5 py-1 font-pk-mono text-[0.6875rem] text-pk-surface-500 tracking-[0.04em]">
          <span>{t("hero.dexNumber", { dex: String(pokemon.dex).padStart(4, "0") })}</span>
          <span>{formLabel}</span>
        </div>
      </div>

      {/* Toolbar row under the portrait, divided from it: the model never renders over controls. */}
      {canToggle && (
        <div className="flex items-start justify-between gap-2 border-t border-white/[0.06] pt-3">
          <div ref={setControlsTarget} className="min-w-0 flex-1" />
          <button
            type="button"
            aria-pressed={displayModel}
            aria-busy={modelPending}
            disabled={variant === null || unsupported || failed}
            title={
              unsupported ? t("hero.modelUnsupported")
                : failed ? t("hero.modelUnavailable")
                  : variant === null ? t("hero.modelNoVariant")
                    : undefined
            }
            onPointerEnter={preload}
            onFocus={preload}
            onTouchStart={preload}
            onClick={() => {
              if (!displayModel) setModelStatus("loading")
              setShowModel(!displayModel)
            }}
            className={`shrink-0 ${displayModel ? heroPillActive : heroPill}`}
          >
            {modelPending && (
              <span aria-hidden="true" className="h-2.5 w-2.5 animate-spin rounded-full border border-current border-t-transparent" />
            )}
            {modelPending ? t("hero.modelLoading") : t(displayModel ? "hero.modelClose" : "hero.modelOpen")}
          </button>
        </div>
      )}

      <div className="flex justify-center gap-2">
        {types?.map((type) => (
          <TypeChip key={type} type={type} size="lg" />
        ))}
      </div>

      {pokemon.forms.length > 1 && (
        <div>
          <div className="font-pk-mono text-[0.625rem] tracking-[0.12em] uppercase text-pk-surface-400 mb-2 flex items-center gap-2 before:content-[''] before:w-3.5 before:h-px before:bg-current">
            {t("hero.forms")}
          </div>
          <div className="bg-white/[0.04] border border-white/[0.06] rounded-[10px] p-1 flex gap-0.5">
            {pokemon.forms.map((form, idx) => {
              const fFormName = form.name || "base"
              const isCurrent = idx === formIndex
              return (
                <Link
                  key={fFormName}
                  href={`/smartrotom/pokedex/entrada/${pokemon.dex}/${idx + 1}`}
                  prefetch={true}
                  aria-pressed={isCurrent}
                  className={`flex-1 text-center text-xs font-medium py-2 px-2.5 rounded-[7px] transition-colors ${
                    isCurrent ? "bg-pk-primary-400/[0.14] text-pk-primary-200" : "text-pk-surface-400 hover:text-pk-surface-100 hover:bg-white/[0.04]"
                  }`}
                >
                  {getForm(fFormName, t) || t("hero.baseForm")}
                </Link>
              )
            })}
          </div>
        </div>
      )}

      {rank && (
        <div className="flex items-center gap-3 bg-white/[0.02] border border-white/[0.05] rounded-xl p-[12px_14px]">
          <div
            className="w-[2.875rem] h-[2.875rem] rounded-xl grid place-items-center font-pk-display font-extrabold text-[1.375rem]"
            style={{ background: "rgba(251,191,36,.15)", color: "#fbbf24", border: "1px solid #fbbf24", boxShadow: "0 0 12px rgba(251,191,36,.2)" }}
          >
            {rank.tier?.[0] || "?"}
          </div>
          <div className="flex-1 min-w-0 flex flex-col gap-0.5">
            <b className="text-[0.78125rem] text-pk-surface-100 font-semibold">Ficus Ranking</b>
            <span className="text-[0.6875rem] text-pk-surface-400">{rank.ranking > 0 ? t("hero.rankingPosition", { rank: rank.ranking }) : t("hero.unranked")}</span>
          </div>
          <div className="font-pk-display font-bold text-[1.1875rem] text-pk-surface-50 tabular-nums">{rank.ranking > 0 ? `#${rank.ranking}` : "—"}</div>
        </div>
      )}
    </div>
  )
}
