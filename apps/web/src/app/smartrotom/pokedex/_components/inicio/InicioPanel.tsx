"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import Link from "next/link"
import { useLocale, useTranslations } from "next-intl"
import { useRotomRequestGated } from "@/hooks/useRotomRequest"
import { PokemonService } from "@/services/api/smartrotom/pokemonService"
import { usePokemonStore } from "@/stores/pokemonStore"
import { useSpriteManifestStore } from "@/stores/spriteManifestStore"
import { getSpriteUrl } from "@/utils/spriteUtils"
import { getPokemonId } from "../../dexUtils"
import { formTypes } from "../../_hooks/useCatalogue"
import { useFavorite } from "../../_hooks/useFavorites"
import { levelLine, type SpawnLevelRow } from "../../_utils/inicio"
import { RARITY_META } from "../../_utils/dexMeta"
import { regionName } from "../../_utils/generation"
import { classifyRarity, formatPct, spawnLabel } from "../../_utils/spawnRarity"
import { accentForUi, resolveAccent } from "../../_utils/typeAccent"
import { FollowMark } from "../DexBrand"
import type { PossibleSpawn } from "../PossibleSpawns"
import { StatusPill, TypeChips } from "../ui"
import { entryHref, RarityPips, type TileStatus } from "./InicioTile"

// ---- The sprite's opaque box -----------------------------------------------------------------

type Box = { x: number; y: number; w: number; h: number; nw: number; nh: number }
const boxes = new Map<string, Box | "error">()

/** Where the sprite's opaque pixels are, measured once per URL. Falls back to the whole image when the canvas cannot be read. */
function measureBox(url: string): Promise<Box | "error"> {
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      const nw = img.naturalWidth
      const nh = img.naturalHeight
      let box: Box = { x: 0, y: 0, w: nw, h: nh, nw, nh }
      try {
        const canvas = document.createElement("canvas")
        canvas.width = nw
        canvas.height = nh
        const ctx = canvas.getContext("2d", { willReadFrequently: true })
        if (ctx) {
          ctx.drawImage(img, 0, 0)
          const { data } = ctx.getImageData(0, 0, nw, nh)
          let x0 = nw
          let y0 = nh
          let x1 = -1
          let y1 = -1
          for (let y = 0; y < nh; y++) {
            for (let x = 0; x < nw; x++) {
              if (data[(y * nw + x) * 4 + 3] > 8) {
                if (x < x0) x0 = x
                if (x > x1) x1 = x
                if (y < y0) y0 = y
                if (y > y1) y1 = y
              }
            }
          }
          if (x1 >= x0 && y1 >= y0) box = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, nw, nh }
        }
      } catch {
        // A cross-origin image cannot be read back: the whole image is the box.
      }
      resolve(box)
    }
    img.onerror = () => resolve("error")
    img.src = url
  })
}

function useSpriteBox(url: string | null): Box | "error" | null {
  const [box, setBox] = useState<Box | "error" | null>(() => (url ? (boxes.get(url) ?? null) : null))
  useEffect(() => {
    if (!url) {
      setBox(null)
      return
    }
    const cached = boxes.get(url)
    if (cached) {
      setBox(cached)
      return
    }
    setBox(null)
    let live = true
    void measureBox(url).then((result) => {
      boxes.set(url, result)
      if (live) setBox(result)
    })
    return () => {
      live = false
    }
  }, [url])
  return box
}

export function useElementSize<T extends HTMLElement>(): [(node: T | null) => void, { w: number; h: number } | null] {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const observer = useRef<ResizeObserver | null>(null)
  const ref = useCallback((node: T | null) => {
    observer.current?.disconnect()
    observer.current = null
    if (!node) return
    const measure = () => setSize((prev) => (prev && prev.w === node.clientWidth && prev.h === node.clientHeight ? prev : { w: node.clientWidth, h: node.clientHeight }))
    measure()
    observer.current = new ResizeObserver(measure)
    observer.current.observe(node)
  }, [])
  useEffect(() => () => observer.current?.disconnect(), [])
  return [ref, size]
}

// A black silhouette with a light contour, as the rest of the Pokédex draws what is not seen yet.
const SILHOUETTE = "brightness-0 drop-shadow-[0_0_1px_rgba(205,215,227,0.85)] invert-[.3]"
const STAGE_FILL = 0.85

function PanelSprite({ spawn, unseen, stage }: { spawn: PossibleSpawn; unseen: boolean; stage: { w: number; h: number } | null }) {
  const manifest = useSpriteManifestStore((state) => state.manifest)
  const url = useMemo(
    () => (manifest ? getSpriteUrl({ id: spawn.dex, form: spawn.form || "base", palette: spawn.palette || "none" }) : null),
    [manifest, spawn.dex, spawn.form, spawn.palette],
  )
  const box = useSpriteBox(url)
  if (!url || !stage || !box || box === "error") return null
  // The largest whole scale at which the art takes about 85 % of the stage; 6 % over is allowed before dropping a step.
  const scale = Math.max(1, Math.floor(Math.min((stage.w * STAGE_FILL) / box.w, (stage.h * STAGE_FILL) / box.h) + 0.06))
  return (
    <div className="relative z-[1] flex-none overflow-hidden" style={{ width: box.w * scale, height: box.h * scale }}>
      <img
        src={url}
        alt=""
        draggable={false}
        className={`absolute max-w-none ${unseen ? SILHOUETTE : ""}`}
        style={{ left: -box.x * scale, top: -box.y * scale, width: box.nw * scale, height: box.nh * scale, imageRendering: "pixelated" }}
      />
    </div>
  )
}

// ---- Levels ----------------------------------------------------------------------------------

function Levels({ spawn }: { spawn: PossibleSpawn }) {
  const t = useTranslations("pokedex")
  const request = useRotomRequestGated<unknown>(true, PokemonService.getSpawns, getPokemonId(spawn.species, spawn.form || "base"))
  const line = useMemo(() => levelLine(request.data as SpawnLevelRow[] | undefined), [request.data])

  let body: string | null = null
  if (!request.isLoading) {
    if (request.error) body = t("panel.levelsError")
    else if (!line) body = t("panel.levelsNone")
    else {
      // Times and location types are Pixelmon enums; their labels live in spawns.json, an unknown one shows as it is.
      const method = line.method ? (t.has(line.method.toLowerCase()) ? t(line.method.toLowerCase()) : line.method) : t("spawnTable.methodGround")
      const levels = line.min === line.max ? t("panel.levelOne", { level: line.min, method }) : t("panel.levels", { min: line.min, max: line.max, method })
      body = `${levels} · ${t("panel.levelsScope")}`
    }
  }
  return (
    <p className="m-0 flex min-h-[18px] items-start gap-2 text-[13px] leading-[18px] text-pk-tx-2 pk-compact:min-h-[36px] pk-compact:text-[12.5px]" aria-busy={request.isLoading}>
      <svg aria-hidden="true" className="mt-[2px] flex-none text-pk-tx-3" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
      {body === null ? <span aria-hidden="true" className="pk-sk mt-[3px] block h-3 w-3/4" /> : <span className="min-w-0 [overflow-wrap:anywhere]">{body}</span>}
    </p>
  )
}

// ---- The panel -------------------------------------------------------------------------------

type DexStatusName = "caught" | "seen" | "shiny" | "unknown"

function statusName(status: TileStatus): DexStatusName | null {
  if (typeof status !== "number") return null
  return status === 1 ? "seen" : status === 2 ? "caught" : status === 3 ? "shiny" : "unknown"
}

export type InicioPanelProps = {
  loading: boolean
  /** The tile shown: the hovered or focused one, else the selection. */
  spawn: PossibleSpawn | null
  status: TileStatus
  sample: boolean
  stale: boolean
  /** The tile's place in board order and the size of the scope it counts in. */
  ordinal: { n: number; total: number } | null
  /** Why nothing is chosen: the filter keeps none, or there are no signals yet. */
  empty: "filtered" | "yet"
  /** The Pokédex request failed: the capture state is unknown, which is not «not captured». */
  dexUnknown?: boolean
}

/**
 * The chosen signal, large: the sprite at a whole-number scale on the radar stage, its place in the
 * rarity order, name, types, state, chance and levels, and the two actions at the bottom. The stage
 * is the only flexible row: it gives way before anything else is cut, and the name wraps.
 */
export function InicioPanel({ loading, spawn, status, sample, stale, ordinal, empty, dexUnknown = false }: InicioPanelProps) {
  const t = useTranslations("pokedex")
  const locale = useLocale()
  const pokemonByDex = usePokemonStore((state) => state.pokemonByDex)
  const [stageRef, stage] = useElementSize<HTMLDivElement>()
  const form = spawn?.form || "base"
  const [followed, toggleFollow] = useFavorite(spawn?.dex ?? 0, form)

  const shell = "min-h-0 min-w-0 flex-col gap-3 overflow-hidden border-l border-pk-ln-1 bg-pk-gr-1 p-3.5 pk-compact:gap-2 pk-compact:p-2 flex"

  if (loading) {
    return (
      <aside aria-hidden="true" className={shell}>
        <div className="pk-sk min-h-[110px] flex-1 basis-0 pk-compact:min-h-[64px]" />
        <div className="flex min-w-0 flex-none flex-col gap-2 pk-compact:gap-1.5">
          <div className="pk-sk h-[14.4px] w-1/3" />
          <div className="pk-sk h-[27.3px] w-3/5 pk-compact:h-[21px]" />
          <div className="pk-sk h-7 w-2/5" />
          <div className="pk-sk h-[21.7px] w-1/2" />
          <div className="pk-sk h-[18px] w-4/5 pk-compact:h-9" />
        </div>
        <div className="pk-sk h-10 flex-none pk-compact:h-8" />
      </aside>
    )
  }

  if (!spawn) {
    return (
      <aside aria-label={t("panel.label")} className={`${shell} items-center justify-center text-center`}>
        <p className="m-0 max-w-[28ch] text-[14px] text-pk-tx-2">{empty === "filtered" ? t("panel.noneFiltered") : t("panel.noneYet")}</p>
      </aside>
    )
  }

  const unseen = status === 0
  const catalogueReady = Boolean(pokemonByDex[spawn.dex])
  const types = formTypes(pokemonByDex[spawn.dex], form)
  const accent = resolveAccent(types)
  const tier = classifyRarity(spawn.percentage)
  const no = String(spawn.dex).padStart(4, "0")
  const name = spawnLabel(t, spawn, unseen)
  const generation = Number(pokemonByDex[spawn.dex]?.generation) || 0
  const region = generation > 0 ? regionName(t, generation) : null
  const state = statusName(status)
  const kicker = sample
    ? t("panel.kickerSample")
    : stale
      ? t("panel.kickerLast")
      : ordinal
        ? ordinal.n === 1
          ? t("panel.kickerFirst", { total: ordinal.total })
          : t("panel.kickerNth", { n: ordinal.n, total: ordinal.total })
        : ""

  return (
    <aside
      aria-label={t("panel.label")}
      className={shell}
      style={{ "--pk-ac": accent.primary, "--pk-ac-ui": accentForUi(accent.primary) } as CSSProperties}
    >
      <div
        ref={stageRef}
        className="pk-brk relative isolate flex min-h-[110px] flex-1 basis-0 items-center justify-center overflow-hidden rounded-[8px] border border-pk-ln-1 bg-pk-gr-0 pk-compact:min-h-[64px]"
        style={{ backgroundColor: `color-mix(in srgb, ${accent.primary} 14%, #0e0c0b)` }}
      >
        <div aria-hidden="true" className="pk-radar" />
        <PanelSprite spawn={spawn} unseen={unseen} stage={stage} />
      </div>

      <div className="flex min-w-0 flex-none flex-col gap-2 pk-compact:gap-1.5">
        {kicker && <p className="m-0 font-pk-mono text-[12px] leading-[1.2] text-pk-tx-3">{kicker}</p>}
        <h2 className="m-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0 font-pc-display text-[26px] font-bold leading-[1.05] text-pk-tx-1 pk-compact:text-[20px]">
          <span className="font-pk-mono text-[13px] font-medium leading-none text-pk-tx-3">{t("hero.dexNumber", { dex: no })}</span>
          <span className="min-w-0 [overflow-wrap:anywhere]">{name}</span>
        </h2>

        {unseen ? (
          <p className="m-0 flex min-h-7 items-center text-[13px] text-pk-tx-2">{region ? t("panel.region", { region }) : null}</p>
        ) : (
          <div className="flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1.5">
            {catalogueReady ? (
              <>
                <TypeChips types={types} size="md" />
                {state ? (
                  <StatusPill status={state} size="lg" />
                ) : dexUnknown ? (
                  <span className="inline-flex h-7 items-center whitespace-nowrap rounded-full border border-dashed border-pk-ln-3 px-[11px] text-[13px] font-semibold text-pk-tx-2">{t("panel.statusUnavailable")}</span>
                ) : null}
              </>
            ) : (
              <span aria-hidden="true" className="pk-sk block h-7 w-2/5" />
            )}
          </div>
        )}

        {!sample && (
          <p className="m-0 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: RARITY_META[tier].fg }}>
              <RarityPips tier={tier} />
              {t(RARITY_META[tier].labelKey)}
            </span>
            <span className="font-pk-mono text-[14px] font-semibold tabular-nums text-pk-tx-1">{formatPct(spawn.percentage, locale)} %</span>
          </p>
        )}

        {!sample && (unseen ? <div aria-hidden="true" className="min-h-[18px] pk-compact:min-h-[36px]" /> : <Levels key={`${spawn.species}:${form}`} spawn={spawn} />)}
      </div>

      <div className="grid flex-none grid-cols-[minmax(0,1fr)_auto] gap-2">
        {!unseen && (
          <Link
            href={entryHref(spawn)}
            className="pk-primary inline-flex h-10 min-w-0 items-center justify-center gap-2 rounded-[7px] px-4 text-[14px] font-semibold pk-compact:h-8 pk-compact:px-2.5 pk-compact:text-[13px]"
          >
            <span className="truncate">{t("panel.open")}</span>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        )}
        <button
          type="button"
          onClick={toggleFollow}
          className={`inline-flex h-10 items-center justify-center gap-2 rounded-[7px] border border-pk-ln-3 px-3.5 text-[14px] font-semibold text-pk-tx-1 hover:bg-pk-gr-3 pk-compact:h-8 pk-compact:px-2.5 pk-compact:text-[13px] ${unseen ? "col-span-2" : ""}`}
        >
          {followed ? (
            <FollowMark size={16} />
          ) : (
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          )}
          {followed ? t("panel.following") : t("panel.follow")}
        </button>
      </div>
    </aside>
  )
}
