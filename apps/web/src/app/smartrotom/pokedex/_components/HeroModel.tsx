"use client"

import { lazy, Suspense, useEffect, useState } from "react"
import { useTranslations } from "next-intl"
import { findVariant, modelVariantKey, type ModelEntry } from "@boffmedia/tools-pokemon/model-catalog"
import { modelAssetUrl } from "../_utils/modelCatalog"
import { useSpeciesModels } from "../_hooks/useSpeciesModels"
import { PokemonSprite } from "./PokemonSprite"

// three.js stays out of the landing's main chunk: the viewer loads once the hero has something to show.
// Where the feet go in the viewer's clip space: the stage floor's centre sits 82% down the stage
// and the model box spans 4%–100% of it, so 1 - 2 * (82 - 4) / 96.
const FLOOR_Y = -0.625

const ModelViewer = lazy(() => import("@boffmedia/tools-pokemon/model-viewer").then((m) => ({ default: m.ModelViewer })))

/**
 * The landing showcase's Pokémon: the sprite first, then — when the entry is revealed and has a
 * Pixelmon model — the animated 3D model cross-fading over it. Unrevealed entries stay a
 * silhouette sprite (the model is gated by the same rule as the sprite). Any failure, or no
 * WebGL, keeps the sprite.
 */
export function HeroModel({
  dex,
  form,
  palette,
  name,
  revealed,
  playing,
}: {
  dex: number
  form: string
  palette: string
  name: string
  revealed: boolean
  playing: boolean
}) {
  const t = useTranslations("pokedex.hero")
  const models = useSpeciesModels(dex, revealed)
  const variant = models.shard ? findVariant(models.shard, { form, gender: "ALL", palette }) ?? findVariant(models.shard, { form, gender: "MALE", palette }) : null
  const key = variant ? modelVariantKey(variant, dex) : null
  // The entry the viewer has on screen (it reports each swap), and the variant that failed, if any.
  const [shown, setShown] = useState<ModelEntry | null>(null)
  const [failedKey, setFailedKey] = useState<string | null>(null)
  const [unsupported, setUnsupported] = useState(false)
  const ready = variant !== null && shown === variant
  const failed = key !== null && failedKey === key
  const show = revealed && variant !== null && !unsupported && !failed
  // The viewer stays mounted across the showcase rotation (one WebGL context, variants swapped
  // inside it). Between models — next shard loading, an unseen entry, no model — it keeps the last
  // one, hidden and paused, so the render loop idles.
  const [last, setLast] = useState<typeof variant>(null)
  useEffect(() => {
    if (variant) setLast(variant)
  }, [variant])
  const entry = variant ?? last

  // A new Pokémon stays on its sprite until the viewer reports that its own model is on screen.

  return (
    <div className="dex-hero-model" data-model={ready && show ? "shown" : "sprite"}>
      {/* The fade lives on the wrapper: the entrance animation holds opacity (fill "both"), so the
          two cannot share an element or the sprite never fades under the model. */}
      <div className={`absolute inset-0 transition-opacity duration-500 ${ready && show ? "opacity-0" : "opacity-100"}`}>
        <div key={`${dex}:${form}:${palette}`} className="dex-hero-sprite dex-show-in" data-unseen={!revealed}>
          <PokemonSprite id={dex} form={form} palette={palette} width={240} height={240} hide={true} />
        </div>
      </div>
      {entry && !unsupported && (
        <div className={`absolute inset-0 transition-opacity duration-500 ${ready && show ? "opacity-100" : "opacity-0"}`} aria-hidden={!(ready && show)}>
          <Suspense fallback={null}>
            <ModelViewer
              entry={entry}
              assetUrl={modelAssetUrl}
              anchor={FLOOR_Y}
              playing={playing && show}
              label={t("modelLabel", { name })}
              loading={t("modelLoading")}
              error={t("modelUnavailable")}
              showStatus={false}
              onUnsupported={() => setUnsupported(true)}
              onShown={(next) => setShown(next as ModelEntry)}
              onError={() => setFailedKey(key)}
            />
          </Suspense>
        </div>
      )}
    </div>
  )
}
