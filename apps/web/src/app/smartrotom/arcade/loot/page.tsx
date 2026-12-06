"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import type { OpenLootBoxResponseDto } from "@boffmedia/shared"
import { userMessageFrom } from "@/services/boffAPI"
import {
  useArcadeInventory,
  useArcadeUuid,
  useLootboxConfig,
  useOpenLootbox,
} from "../_hooks/queries"
import {
  boxAccent,
  ownedBoxes,
  resolveBoxes,
  totalBoxesOwned,
  type ResolvedBox,
} from "../_utils/inventory"
import {
  Button,
  Icon,
  Panel,
  SectionTitle,
  Skeleton,
  Tag,
  type ArAccent,
} from "../_components/ui"
import { BoxCarousel } from "./_components/BoxCarousel"
import { BoxOddsPanel } from "./_components/BoxOddsPanel"
import { LootInfoModal } from "./_components/LootInfoModal"
import { OpeningStage } from "./_components/OpeningStage"

interface OpenSession {
  /** Bumped per open so back-to-back rolls remount the reel instead of reusing it. */
  nonce: number
  box: ResolvedBox
  result: OpenLootBoxResponseDto
}

// SectionTitle has no lime accent, so the green box borrows the system cyan.
const TITLE_ACCENT: Record<string, ArAccent> = {
  cyan: "cyan",
  lime: "cyan",
  magenta: "magenta",
  violet: "violet",
  amber: "amber",
}

export default function LootPage() {
  const t = useTranslations("arcade")
  const uuid = useArcadeUuid()
  const config = useLootboxConfig()
  const inventory = useArcadeInventory()
  const openBox = useOpenLootbox()

  const [index, setIndex] = useState(0)
  const [info, setInfo] = useState(false)
  const [session, setSession] = useState<OpenSession | null>(null)

  const boxes = resolveBoxes(config.data)
  const owned = ownedBoxes(inventory.data, boxes)
  const total = totalBoxesOwned(owned)
  const box: ResolvedBox | undefined = boxes[Math.min(index, Math.max(boxes.length - 1, 0))]

  const open = async (target: ResolvedBox) => {
    if (openBox.isPending) return
    try {
      const result = await openBox.mutateAsync(target.id)
      setSession((prev) => ({ nonce: (prev?.nonce ?? 0) + 1, box: target, result }))
    } catch {
      // `openBox.isError` renders the failure; a rejected promise must not bubble.
    }
  }

  if (config.isLoading || inventory.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-[4.25rem] rounded-2xl" />
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <Skeleton className="h-[23.75rem] rounded-2xl" />
          <Skeleton className="h-[23.75rem] rounded-2xl" />
        </div>
      </div>
    )
  }

  if (config.isError || boxes.length === 0) {
    return (
      <Panel tone="deep">
        <p role="alert" className="font-ar-mono text-[0.75rem] text-ar-danger">
          {t("loot.noBoxesLoaded")}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          icon={<Icon.Reset s={12} />}
          onClick={() => void config.refetch()}
        >
          {t("common.retry")}
        </Button>
      </Panel>
    )
  }

  if (session) {
    return (
      <OpeningStage
        key={session.nonce}
        box={session.box}
        result={session.result}
        owned={owned[session.box.id] ?? 0}
        opening={openBox.isPending}
        onOpenAnother={() => void open(session.box)}
        onBack={() => setSession(null)}
      />
    )
  }

  return (
    <>
      <Panel tone="deep" tight className="mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex items-center gap-3.5">
            <Button variant="neutral" size="sm" href="/smartrotom/arcade" icon={<Icon.Chevron s={12} dir="left" />}>
              {t("sidebar.arcade")}
            </Button>
            <span className="ar-chrom font-ar-display text-[0.9375rem] text-ar-ink">{t("loot.title")}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {total === 0 ? (
              <Tag variant="neutral" size="md">
                {t("loot.noBoxes")}
              </Tag>
            ) : (
              boxes
                .filter((b) => (owned[b.id] ?? 0) > 0)
                .map((b) => (
                  <Tag key={b.id} variant={boxAccent(b.theme)} size="md">
                    {owned[b.id]}× {b.name}
                  </Tag>
                ))
            )}
            <Button variant="ghost" size="sm" href="/smartrotom/arcade/coleccion" icon={<Icon.Grid s={12} />}>
              {t("loot.miCollection")}
            </Button>
          </div>
        </div>
      </Panel>

      {!uuid && (
        <Panel tone="deep" tight className="mb-4">
          <p role="alert" className="font-ar-mono text-[0.75rem] text-ar-amber">
            {t("common.loginRequiredBoxes")}
          </p>
        </Panel>
      )}

      {openBox.isError && (
        <Panel tone="deep" tight className="mb-4">
          <p role="alert" className="font-ar-mono text-[0.75rem] text-ar-danger">
            {userMessageFrom(openBox.error, t("loot.boxOpenError"))}
          </p>
        </Panel>
      )}

      {box && (
        <>
          <SectionTitle
            kicker={t("loot.selectBox")}
            title={box.name}
            accent={TITLE_ACCENT[boxAccent(box.theme)] ?? "violet"}
            right={
              <Button
                variant="neutral"
                size="sm"
                icon={<Icon.Info s={12} />}
                onClick={() => setInfo(true)}
              >
                {t("loot.howItWorks")}
              </Button>
            }
          />

          <div className="grid items-start gap-4 lg:grid-cols-[1.4fr_1fr]">
            <BoxCarousel boxes={boxes} index={index} onIndex={setIndex} owned={owned} />
            <BoxOddsPanel
              box={box}
              owned={owned[box.id] ?? 0}
              opening={openBox.isPending}
              onOpen={() => void open(box)}
              onShowInfo={() => setInfo(true)}
            />
          </div>
        </>
      )}

      <LootInfoModal open={info} onClose={() => setInfo(false)} box={box} />
    </>
  )
}
