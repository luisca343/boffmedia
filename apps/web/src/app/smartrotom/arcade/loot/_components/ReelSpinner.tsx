"use client"

import { useEffect, useRef, type CSSProperties } from "react"
import { useTranslations } from "next-intl"
import { getItemName } from "@/lib/intlUtils"
import { cn } from "@/lib/utils"
import { useArcadePrefs } from "../../_hooks/useArcadePrefs"
import { levelOf } from "../../_utils/album"
import { artKindOf, ItemArt } from "../../_components/ItemArt"
import { REEL_STRIDE, REEL_TILE, useReelSpin } from "../_hooks/useReelSpin"
import type { ReelTile } from "../_utils/reel"

/** One face of the reel: the prize on a dark window over a cream label with its rarity band. */
function Face({ tile, small, winner }: { tile: ReelTile; small?: boolean; winner?: boolean }) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  return (
    <div
      className={cn(
        "ar-rar mx-1 flex shrink-0 flex-col overflow-hidden rounded-lg border-2 border-ar-tile-line text-[#2a1512]",
        small ? "h-[92px]" : "h-[130px]",
        winner && "shadow-[0_0_0_4px_#ffc24a,0_0_calc(34px*var(--ar-glow))_#ffc24a]",
      )}
      style={{ width: REEL_TILE }}
      data-r={levelOf(tile.rarity)}
    >
      <span className={cn("grid w-full place-items-center bg-[#1f0e08]", small ? "h-[44px]" : "h-[63px]")}>
        <ItemArt kind={artKindOf(tile.type ?? "item")} itemId={tile.data || tile.id} size={small ? 30 : 42} />
      </span>
      <b
        className={cn(
          "line-clamp-2 flex flex-1 items-center justify-center border-t-2 border-ar-tile-line bg-ar-tile px-1 text-center font-ar font-bold leading-[1.15]",
          small ? "text-[11.5px]" : "text-[13px]",
        )}
      >
        {getItemName(tRoot, tile.id, tile.type)}
      </b>
      <small className="w-full bg-[color:var(--ar-rcd)] py-[3px] text-center font-ar text-[11.5px] font-bold text-white">
        {t(`rarity.${tile.rarity}`)}
      </small>
    </div>
  )
}

/** The chrome frame, the dark window and the red marker every reel shares. */
function Frame({
  small,
  idle,
  settled,
  label,
  children,
  trackProps,
}: {
  small?: boolean
  idle?: boolean
  settled?: boolean
  label: string
  children: React.ReactNode
  trackProps: React.HTMLAttributes<HTMLDivElement> & { ref?: React.Ref<HTMLDivElement> }
}) {
  const { className, ...rest } = trackProps
  return (
    <div
      className={cn("ar-reel ar-chrome rounded-2xl p-[9px] shadow-[0_6px_0_rgb(0_0_0/.35)]", small ? "h-[124px]" : "h-[166px]")}
      data-idle={idle ? "" : undefined}
      data-settled={settled ? "" : undefined}
      role="img"
      aria-label={label}
    >
      <div className="relative h-full overflow-hidden rounded-[9px] border-2 border-[#0c0504] bg-ar-screen shadow-[inset_0_14px_18px_-10px_#000,inset_0_-14px_18px_-10px_#000]">
        <div className={cn("ar-reel-track absolute bottom-0 left-1/2 top-0 flex items-center will-change-transform", className)} {...rest}>
          {children}
        </div>
        <i aria-hidden className="ar-reel-mark pointer-events-none absolute inset-y-0 left-1/2 -ml-0.5 w-1 bg-ar-pri">
          <span className="absolute -left-2.5 top-0 h-4 w-6 bg-ar-pri [clip-path:polygon(0_0,100%_0,50%_100%)]" />
          <span className="absolute -left-2.5 bottom-0 h-4 w-6 rotate-180 bg-ar-pri [clip-path:polygon(0_0,100%_0,50%_100%)]" />
        </i>
      </div>
    </div>
  )
}

export interface ReelIdleProps {
  /** The box's own items; the reel crawls through them three times over. */
  tiles: ReelTile[]
  label: string
}

/** The reel at rest: the box's items drifting past the marker until a box is opened. */
export function ReelIdle({ tiles, label }: ReelIdleProps) {
  const loop = tiles.length * REEL_STRIDE
  const faces = [0, 1, 2].flatMap((copy) => tiles.map((tile) => ({ tile, key: `${copy}-${tile.key}` })))
  return (
    <Frame idle label={label} trackProps={{ style: { "--ar-loop": `${loop}px`, transform: `translateX(-${loop}px)` } as CSSProperties }}>
      {faces.map(({ tile, key }) => (
        <Face key={key} tile={tile} />
      ))}
    </Frame>
  )
}

export interface ReelSpinnerProps {
  tiles: ReelTile[]
  winningPosition: number
  /** Fired once the winner has landed and the reveal beat has passed. */
  onRevealed: () => void
  /** The smaller reel of Abrir todas. */
  small?: boolean
  /** Position in a stack: reel n starts 350 ms after reel n-1, and only reel 0 ticks. */
  index?: number
}

const STAGGER_MS = 350

/**
 * The spinning reel. The server already decided the prize: `winningPosition` is where the
 * track stops, whatever the animation does. Movimiento off (or Saltar) lands on it at once.
 */
export function ReelSpinner({ tiles, winningPosition, onRevealed, small, index = 0 }: ReelSpinnerProps) {
  const t = useTranslations("arcade")
  const { sound, motion } = useArcadePrefs()

  const spin = useReelSpin({
    winningPosition,
    tileCount: tiles.length,
    sound: sound && index === 0,
    reduceMotion: !motion,
    delayMs: index * STAGGER_MS,
  })

  const fired = useRef(false)
  useEffect(() => {
    if (spin.revealed && !fired.current) {
      fired.current = true
      onRevealed()
    }
  }, [spin.revealed, onRevealed])

  return (
    <Frame
      small={small}
      settled={spin.settled}
      label={spin.settled ? t("loot.reelAriaSettled") : t("loot.reelAriaSpinning")}
      trackProps={{
        ref: spin.trackRef,
        style: {
          transform: `translateX(-${spin.offset}px)`,
          transition: spin.durationMs ? `transform ${spin.durationMs}ms ${spin.ease} ${spin.delayMs}ms` : undefined,
        },
      }}
    >
      {tiles.map((tile, i) => (
        <Face key={tile.key} tile={tile} small={small} winner={spin.settled && i === winningPosition} />
      ))}
    </Frame>
  )
}
