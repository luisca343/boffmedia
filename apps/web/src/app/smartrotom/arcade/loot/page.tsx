"use client"

import { useState, type ReactNode } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "next-intl"
import type { OpenLootBoxResponseDto } from "@boffmedia/shared"
import { userMessageFrom } from "@/services/boffAPI"
import {
  arcadeKeys,
  openLootboxRequest,
  useArcadeInventory,
  useArcadeUuid,
  useLootboxConfig,
  useOpenLootbox,
} from "../_hooks/queries"
import { useToast } from "../_hooks/useToast"
import { boxAccent, ownedBoxes, resolveBoxes, totalBoxesOwned, type ResolvedBox } from "../_utils/inventory"
import {
  Button,
  Icon,
  Panel,
  ProgressBar,
  SectionTitle,
  Skeleton,
  type ArAccent,
} from "../_components/ui"
import { PremiosHeader } from "../_components/PremiosHeader"
import { BoxCarousel } from "./_components/BoxCarousel"
import { BoxOddsPanel } from "./_components/BoxOddsPanel"
import { LootInfoModal } from "./_components/LootInfoModal"
import { OpenAllSummary } from "./_components/OpenAllSummary"
import { OpeningStage } from "./_components/OpeningStage"
import { OPEN_ALL_MAX, runOpenAll } from "./_utils/openAll"

interface OpenSession {
  /** Bumped per open so back-to-back rolls remount the reel instead of reusing it. */
  nonce: number
  box: ResolvedBox
  result: OpenLootBoxResponseDto
}

interface OpenAllProgress {
  done: number
  total: number
}

interface OpenAllOutcome {
  opened: OpenLootBoxResponseDto[]
  errorMessage: string | null
  box: ResolvedBox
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
  const qc = useQueryClient()
  const toast = useToast()
  const config = useLootboxConfig()
  const inventory = useArcadeInventory()
  const openBox = useOpenLootbox()

  const [index, setIndex] = useState(0)
  const [info, setInfo] = useState(false)
  const [session, setSession] = useState<OpenSession | null>(null)
  const [progress, setProgress] = useState<OpenAllProgress | null>(null)
  const [outcome, setOutcome] = useState<OpenAllOutcome | null>(null)

  const boxes = resolveBoxes(config.data)
  const owned = ownedBoxes(inventory.data, boxes)
  const total = totalBoxesOwned(owned)
  const box: ResolvedBox | undefined = boxes[Math.min(index, Math.max(boxes.length - 1, 0))]
  const busy = openBox.isPending || progress !== null

  const open = async (target: ResolvedBox) => {
    if (busy) return
    setOutcome(null)
    try {
      const result = await openBox.mutateAsync(target.id)
      setSession((prev) => ({ nonce: (prev?.nonce ?? 0) + 1, box: target, result }))
    } catch {
      // `openBox.isError` renders the failure; a rejected promise must not bubble.
    }
  }

  const openAll = async (target: ResolvedBox) => {
    if (busy || !uuid) return
    const count = owned[target.id] ?? 0
    if (count <= 0) return
    setOutcome(null)
    openBox.reset()
    setProgress({ done: 0, total: Math.min(count, OPEN_ALL_MAX) })
    const res = await runOpenAll({
      owned: count,
      openOne: () => openLootboxRequest(target.id, uuid),
      onProgress: (done, planned) => setProgress({ done, total: planned }),
    })
    // One refresh for the whole run, however it ended.
    await qc.invalidateQueries({ queryKey: arcadeKeys.inventory(uuid) })
    setProgress(null)
    setOutcome({
      opened: res.opened,
      box: target,
      errorMessage: res.error ? userMessageFrom(res.error, t("loot.boxOpenError")) : null,
    })
    if (res.opened.length > 0) toast.show(t("toast.boxesOpened", { count: res.opened.length }))
  }

  let body: ReactNode

  if (config.isLoading || inventory.isLoading) {
    body = (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_18.125rem] min-[1100px]:grid-cols-[minmax(0,1fr)_21.25rem]">
          <Skeleton className="h-[23.75rem] rounded-2xl" />
          <Skeleton className="h-[23.75rem] rounded-2xl" />
        </div>
      </div>
    )
  } else if (config.isError || inventory.isError || boxes.length === 0) {
    body = (
      <Panel tone="deep">
        <p role="alert" className="font-ar text-[0.8125rem] text-ar-danger">
          {t("cajas.loadError")}
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="mt-3"
          icon={<Icon.Reset s={12} />}
          onClick={() => {
            void config.refetch()
            if (uuid) void inventory.refetch()
          }}
        >
          {t("common.retry")}
        </Button>
      </Panel>
    )
  } else if (session) {
    body = (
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
  } else {
    const canOpenAll = Boolean(uuid) && box !== undefined && (owned[box.id] ?? 0) > 0 && !busy
    body = (
      <>
        {!uuid && (
          <Panel tone="deep" tight className="mb-4">
            <p role="alert" className="font-ar text-[0.8125rem] text-ar-amber">
              {t("common.loginRequiredBoxes")}
            </p>
          </Panel>
        )}

        {uuid && total === 0 && (
          <Panel tone="deep" className="mb-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-ar-display text-[0.8125rem] leading-relaxed text-ar-ink">
                  {t("cajas.empty.title")}
                </h2>
                <p className="mt-1.5 max-w-[32rem] font-ar text-[0.8125rem] leading-relaxed text-ar-ink-dim">
                  {t("cajas.empty.body")}
                </p>
              </div>
              <Button variant="accent" size="md" href="/smartrotom/arcade" icon={<Icon.Home s={14} />}>
                {t("cajas.empty.cta")}
              </Button>
            </div>
          </Panel>
        )}

        {openBox.isError && (
          <Panel tone="deep" tight className="mb-4">
            <p role="alert" className="font-ar text-[0.8125rem] text-ar-danger">
              {userMessageFrom(openBox.error, t("loot.boxOpenError"))}
            </p>
          </Panel>
        )}

        {progress && (
          <Panel tone="cyan" tight className="mb-4">
            <div role="status" className="flex flex-col gap-2">
              <span className="font-ar-mono text-[0.75rem] font-bold uppercase tracking-[0.12em] text-ar-cyan">
                {t("cajas.progress", { done: progress.done, total: progress.total })}
              </span>
              <ProgressBar value={progress.done} max={progress.total} tone="cyan" glow />
            </div>
          </Panel>
        )}

        {outcome && (outcome.opened.length > 0 || outcome.errorMessage) && (
          <OpenAllSummary
            opened={outcome.opened}
            errorMessage={outcome.errorMessage}
            remaining={owned[outcome.box.id] ?? 0}
            onClose={() => setOutcome(null)}
          />
        )}

        {box && (
          <>
            <SectionTitle
              kicker={t("loot.selectBox")}
              title={box.name}
              accent={TITLE_ACCENT[boxAccent(box.theme)] ?? "violet"}
              right={
                <div className="flex flex-wrap items-center gap-2">
                  {uuid && total > 0 && (
                    <Button
                      variant="cyan"
                      size="sm"
                      icon={<Icon.Box s={12} />}
                      onClick={() => void openAll(box)}
                      disabled={!canOpenAll}
                      loading={progress !== null}
                      title={t("cajas.openAllHint", { max: OPEN_ALL_MAX })}
                    >
                      {t("cajas.openAll")}
                    </Button>
                  )}
                  <Button variant="neutral" size="sm" icon={<Icon.Info s={12} />} onClick={() => setInfo(true)}>
                    {t("loot.howItWorks")}
                  </Button>
                </div>
              }
            />

            <div className="grid items-start gap-4 sm:grid-cols-[minmax(0,1fr)_18.125rem] min-[1100px]:grid-cols-[minmax(0,1fr)_21.25rem]">
              <BoxCarousel boxes={boxes} index={index} onIndex={setIndex} owned={owned} />
              <BoxOddsPanel
                box={box}
                owned={owned[box.id] ?? 0}
                opening={busy}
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

  return (
    <>
      <PremiosHeader />
      {body}
    </>
  )
}
