"use client"

import { useMemo, useState } from "react"
import { useTranslations } from "next-intl"
import type { OpenLootBoxResponseDto } from "@boffmedia/shared"
import { getItemDescription, getItemName } from "@/lib/intlUtils"
import { ItemImage } from "@/lib/ItemImage"
import { cn } from "@/lib/utils"
import { useToast } from "../../_hooks/useToast"
import { prefersReducedMotion } from "../../_hooks/useCountUp"
import type { ResolvedBox } from "../../_utils/inventory"
import { raritySkin, type ArRarity } from "../../_utils/rarity"
import {
  Button,
  ClaimCelebration,
  Icon,
  Panel,
  Tag,
  type ArCelebrationReward,
  type ArTone,
} from "../../_components/ui"
import { ReelSkipContext } from "../_hooks/useReelSpin"
import { buildReel } from "../_utils/reel"
import { ReelSpinner } from "./ReelSpinner"

export interface OpeningStageProps {
  box: ResolvedBox
  result: OpenLootBoxResponseDto
  /** Boxes of this kind still unopened — gates "abrir otra". */
  owned: number
  /** The next roll is already in flight. */
  opening: boolean
  onOpenAnother: () => void
  onBack: () => void
}

const RARITY_TONE: Record<ArRarity, ArTone> = {
  common: "neutral",
  uncommon: "lime",
  rare: "cyan",
  epic: "violet",
  legendary: "amber",
  mythic: "magenta",
}

export function OpeningStage({
  box,
  result,
  owned,
  opening,
  onOpenAnother,
  onBack,
}: OpeningStageProps) {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const toast = useToast()
  const [settled, setSettled] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const [celebration, setCelebration] = useState<ArCelebrationReward | null>(null)

  const reel = useMemo(() => buildReel(result, box), [result, box])
  const item = result.item
  const rarity = (item?.rarity ?? "common") as ArRarity
  const skin = raritySkin(rarity)
  const name = item ? getItemName(tRoot, item.id, item.type) : ""
  const art = item ? <ItemImage type={item.type} itemId={item.data || item.id} size={64} /> : null

  const onRevealed = () => {
    setSettled(true)
    toast.show(t("toast.boxOpened"))
    if (!item) return
    setCelebration({
      name,
      rarity,
      amount: item.amount && item.amount > 1 ? item.amount : null,
      art: <ItemImage type={item.type} itemId={item.data || item.id} size={72} />,
    })
  }

  const description =
    item && item.type === "pokemon" ? item.data || item.id : item ? getItemDescription(tRoot, item.id) : ""

  return (
    <>
      <Panel tone="deep" tight className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <span className="inline-flex items-center gap-3.5">
            <span className="font-ar-display text-[0.6875rem] text-ar-magenta-2">▸ {t("loot.abriendo")}</span>
            <span className="ar-chrom font-ar-display text-[0.8125rem] text-ar-ink">{box.name}</span>
          </span>
          <span className="font-ar-mono text-[0.6875rem] uppercase tracking-[0.12em] text-ar-cyan">
            {settled ? (
              <span className="text-ar-lime">{t("common.prizeObtained")}</span>
            ) : (
              <span className="motion-reduce:animate-none animate-ar-blink">{t("common.spinning")}</span>
            )}
          </span>
        </div>
      </Panel>

      <Panel tone="deep" className="relative mb-4">
        <div aria-hidden className="ar-horizon opacity-40" />
        <div className="relative z-[2]">
          <div className="mb-3 text-center font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-cyan">
            {settled ? t("loot.prizeObtained") : t("common.spinning")}
          </div>
          {reel.tiles.length > 0 && reel.winningPosition >= 0 ? (
            <ReelSkipContext.Provider value={skipped}>
              <ReelSpinner
                tiles={reel.tiles}
                winningPosition={reel.winningPosition}
                onRevealed={onRevealed}
              />
            </ReelSkipContext.Provider>
          ) : (
            <p role="alert" className="py-8 text-center font-ar-mono text-[0.6875rem] text-ar-danger">
              {t("loot.reelNoServer")}
            </p>
          )}
          {/* Fixed height, so the controls below never shift when Saltar goes away. */}
          <div className="mt-3 flex h-8 justify-center">
            {!settled && !skipped && !prefersReducedMotion() && reel.tiles.length > 0 && (
              <Button variant="neutral" size="sm" icon={<Icon.Chevron s={12} />} onClick={() => setSkipped(true)}>
                {t("cajas.skip")}
              </Button>
            )}
          </div>
        </div>
      </Panel>

      <div
        className={cn(
          "grid gap-4 transition-opacity duration-500 lg:grid-cols-2",
          settled ? "opacity-100" : "opacity-55",
        )}
      >
        <Panel tone="magenta" glow innerClassName="p-5">
          <div className="flex items-center gap-[1.125rem]">
            <div
              className={cn(
                "grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-[14px] border-2",
                settled && "motion-reduce:animate-none animate-ar-float",
              )}
              style={{
                background: `radial-gradient(60% 60% at 50% 40%, ${skin.fg}33, transparent 70%)`,
                borderColor: skin.fg,
                boxShadow: `inset 0 0 30px ${skin.bd}, 0 0 30px ${skin.bd}`,
              }}
            >
              {art}
            </div>
            <div className="min-w-0">
              <Tag variant={RARITY_TONE[rarity]} size="md">
                {t(skin.nameKey)}
              </Tag>
              <div className="ar-chrom mt-2.5 font-ar-display text-[0.9375rem] leading-relaxed text-ar-ink">
                {name}
              </div>
              {item?.amount && item.amount > 1 ? (
                <div className="mt-1.5 font-ar-mono text-xs text-ar-amber">×{item.amount}</div>
              ) : null}
              {description && (
                <p className="mt-1.5 max-w-[16.25rem] font-ar-mono text-[0.6875rem] leading-relaxed text-ar-ink-dim">
                  {description}
                </p>
              )}
            </div>
          </div>
        </Panel>

        <Panel tone="void">
          <div className="mb-3 font-ar-display text-[0.6875rem] uppercase tracking-[0.18em] text-ar-cyan">
            {t("loot.next")}
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="accent"
              size="md"
              icon={<Icon.Box s={14} />}
              onClick={onOpenAnother}
              loading={opening}
              disabled={!settled || owned <= 0}
            >
              {t("loot.openAnotherBtn")}
            </Button>
            <Button
              variant="cyan"
              size="md"
              href="/smartrotom/arcade/coleccion"
              disabled={!settled}
              icon={<Icon.Trophy s={14} />}
            >
              {t("loot.viewMyCollection")}
            </Button>
            <Button
              variant="neutral"
              size="md"
              icon={<Icon.Chevron s={14} dir="left" />}
              onClick={onBack}
              disabled={!settled}
            >
              {t("loot.backToSelector")}
            </Button>
          </div>

          <div className="mt-[1.125rem] rounded-[10px] border border-white/[.07] bg-black/45 px-3.5 py-3">
            <div className="mb-1.5 font-ar-mono text-[0.6875rem] uppercase tracking-[0.12em] text-ar-ink-muted">
              {t("loot.saved")}
            </div>
            <p className="font-ar text-[0.8125rem] leading-relaxed text-ar-ink-dim">
              {t("loot.itemInCollection", { count: owned })}
            </p>
          </div>
        </Panel>
      </div>

      <ClaimCelebration reward={celebration} onClose={() => setCelebration(null)} />
    </>
  )
}
