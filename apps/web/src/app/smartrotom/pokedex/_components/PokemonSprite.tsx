"use client"

import { useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import { StatusIconv2 } from "./StatusIcon"
import Link from "next/link"
import { usePokemonStore } from "@/stores/pokemonStore"
import { Loading } from "@/components/smartrotom/Loading"
import { getItemSprite, getPokemonNameFromIdAndForm, PokedexStatus, spriteVisibility } from "../dexUtils"
import { usePokemonSprite } from "../_hooks/usePokemonSprite"
import { usePokedexData } from "@/hooks/usePokedexData"
import { useSpriteManifestStore } from "@/stores/spriteManifestStore"
import { getResourceSpriteUrl, getSpriteUrl } from "@/utils/spriteUtils"
import { PokedexArtImage as ArtImage, PokedexImageFallback as ImageFallback } from "./PokedexArtImage"

export type PokemonSpriteProps = {
  children?: any
  id: number
  form: string
  palette: string
  width?: number
  height?: number
  pixelated?: boolean
  hide?: boolean
  showStatus?: boolean
  forceBlack?: boolean
  displayName?: boolean
  hideCaught?: boolean
  hideSeen?: boolean
  inverted?: boolean
  url?: string
  /**
   * Exact Pixelmon sprite resource for this variant (from the API's genderProperties). Wins over
   * the manifest, which has no gender; if the image fails to load the manifest sprite is shown.
   */
  resource?: string

  className?: string
}

export type PokemonSpriteLinkProps = PokemonSpriteProps & {
  text?: string
  link?: boolean
}

// An undiscovered Pokémon is a black silhouette with a light contour, so its shape still reads
// on the Pokédex's near-black surfaces (a bare black sprite disappears into them). Tailwind
// composes both into one `filter`, drop-shadow last, so the contour stays light.
const SILHOUETTE = "brightness-0 drop-shadow-[0_0_1px_rgba(205,215,227,0.85)]"

export function PokemonSpriteLink({children, id, form, palette, width = 80, height = 80, pixelated = true, hide = false, showStatus = true, displayName = false, hideCaught = false, hideSeen = false }: PokemonSpriteLinkProps) {
  const {getPokemonStatus, getVisibility} = usePokedexData()
  const status = getPokemonStatus(id, form)
  const isVisible = getVisibility(id, form, hideCaught, hideSeen)

  if (!isVisible) return null

  return (
    <Link
      className="flex w-24 flex-col items-center rounded-sm text-center text-pk-surface-100 hover:bg-pk-surface-800 2xl:w-20"
      href={`/smartrotom/pokedex/entrada/${id}/${form}`}
    >
      <PokemonSprite
        id={id}
        form={form}
        palette={palette}
        width={width}
        height={height}
        pixelated={pixelated}
        hide={hide}
        showStatus={showStatus}
        forceBlack={false}
        displayName={displayName}
        hideCaught={hideCaught}
        hideSeen={hideSeen}
      />
    </Link>
  )
}

export function PokemonSprite({ 
  children, 
  id, 
  form, 
  palette, 
  width = 100, 
  height = 100, 
  url,
  resource,
  pixelated = true,
  hide = false, 
  showStatus = false, 
  forceBlack = false, 
  displayName = false, 
  hideCaught = false, 
  hideSeen = false, 
  inverted = false, 
  className 
}: PokemonSpriteProps) {
  const t = useTranslations("pokedex")
  const { getPokemonStatus } = usePokedexData()
  const status = getPokemonStatus(id, form)
  const visibility = spriteVisibility(status, { hide, hideCaught, hideSeen })
  // Resolved during render, not in an effect: a known URL paints on the first frame instead of
  // flashing a loader on every mount. Subscribing to the manifest re-resolves once it lands.
  const manifest = useSpriteManifestStore((state) => state.manifest)
  const { imageUrl, fallbackUrl } = useMemo(() => {
    const direct = url ? (url.startsWith('http') || url.startsWith('/') ? url : url.replace(/\\/g, '/')) : null
    if (resource && manifest) {
      // The exact per-gender resource first; the manifest sprite if that file is missing.
      const exact = getResourceSpriteUrl(resource, { id, form, palette })
      if (exact) return { imageUrl: exact, fallbackUrl: getSpriteUrl({ id, form, palette }) }
    }
    if (direct) return { imageUrl: direct, fallbackUrl: null }
    if (!manifest) return { imageUrl: null, fallbackUrl: null }
    return { imageUrl: getSpriteUrl({ id, form, palette }) || "/placeholder.svg", fallbackUrl: null }
  }, [manifest, id, form, palette, url, resource])

  if (visibility === "hidden") return null
  // Only while the sprite manifest itself is still loading: a quiet placeholder of the final
  // size, so nothing around it moves when the image arrives.
  if (!imageUrl) return <div aria-hidden="true" style={{ width, height }} className={`rounded-xl bg-white/[0.03] ${className ?? ""}`} />

  const iconFallback = (
    <ImageFallback
      kind="pokemon"
      alt={t("sprite.pokemonAlt")}
      iconSize={Math.max(18, Math.round(Math.min(width, height) * 0.34))}
      style={{ width, height }}
      className="border-0 bg-transparent text-pk-surface-400"
    />
  )

  // The manifest has no sprite for this form (it answers the generic placeholder or the missingno square):
  // the shared dashed placeholder, never that image as a solid black block.
  if (imageUrl === "/placeholder.svg" || imageUrl.includes("/000_missingno/")) return <div style={{ width, height }} className={`grid place-items-center ${className ?? ""}`}>{iconFallback}</div>

  return (
    <>
      <div
        style={{ width, maxHeight: height }}
        className={`relative ${className}`}
      >
        <ArtImage
          width={width}
          height={height}
          src={imageUrl || "/placeholder.svg"}
          alt={t("sprite.pokemonAlt")}
          style={{ imageRendering: pixelated ? "pixelated" : "auto",  height: 'auto' }}
          className={`${visibility === "silhouette" || forceBlack ? `${SILHOUETTE} ${inverted ? "invert" : ""}` : ""}`}
          fit="contain"
          fallback={fallbackUrl && fallbackUrl !== imageUrl ? (
            <ArtImage
              width={width}
              height={height}
              src={fallbackUrl}
              alt={t("sprite.pokemonAlt")}
              style={{ imageRendering: pixelated ? "pixelated" : "auto", height: 'auto' }}
              className={`${visibility === "silhouette" || forceBlack ? `${SILHOUETTE} ${inverted ? "invert" : ""}` : ""}`}
              fit="contain"
              fallback={iconFallback}
            />
          ) : iconFallback}
        />
        {showStatus && (
          <div className="absolute top-1 right-1">
            <StatusIconv2 status={status} palette={palette} width={width} height={height} />
          </div>
        )}
      </div>
      {displayName && <PokemonNameElement id={id} form={form} palette={palette} hide={status === PokedexStatus.UNSEEN && hide} />}
      {children && <div className="text-xs hidden 2xl:block">{children}</div>}
    </>
  )
}

export function PokemonNameElement({
  id,
  form,
  palette,
  hide = false,
}: { id: number; form: string; palette: string; hide?: boolean }) {
  const { getPokemonByDex } = usePokemonStore()
  const [pokemon, setPokemon] = useState() as any

  useEffect(() => {
    if (!getPokemonByDex) return
    getPokemonByDex(id).then((p) => {
      setPokemon(p)
    })
  }, [getPokemonByDex, id, setPokemon]) // Added setPokemon to dependencies

  return <span className="text-xs text-pk-surface-50 text-center">{hide ? '???' : getPokemonNameFromIdAndForm(id, form, pokemon)}</span>
}

export function ItemSprite({ name, width = 100, height = 100 }: { name: string; width?: number; height?: number }) {
  const t = useTranslations("pokedex")
  const [imageUrl, setImageUrl] = useState() as any
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    getItemSprite(name).then((img) => {
      setImageUrl(img)
      setLoaded(true)
    })
  }, [name]) // Added name to dependencies

  if (!loaded) return <Loading width={width} height={height} />
  return (
    <ArtImage
      width={width}
      height={height}
      src={imageUrl?.url || "/placeholder.svg"}
      alt={t("sprite.itemAlt")}
      style={{ imageRendering: "pixelated" }}
      fit="contain"
      fallback={
        <ImageFallback
          alt={t("sprite.itemAlt")}
          style={{ width, height }}
          className="border-0 bg-transparent"
        />
      }
    />
  )
}
