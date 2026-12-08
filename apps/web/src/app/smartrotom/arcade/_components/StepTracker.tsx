"use client"

import Link from "next/link"
import { useTranslations } from "next-intl"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { useArcadeInventory, useArcadeStreak, useArcadeUuid, useLootboxConfig, useRewardsBanner } from "../_hooks/queries"
import { collectionItems, ownedBoxes, remaining, resolveBoxes, totalBoxesOwned } from "../_utils/inventory"
import { rewardView } from "../_utils/rewards"
import { deriveSteps, type StepId } from "../_utils/steps"
import { CLAIM_BUTTON_ID } from "./Marquee"
import { Icon, Skeleton } from "./ui"

const SIGN_IN_HREF = "/entrar"
const STEP_ORDER: StepId[] = ["claim", "play", "open", "deliver"]

const ROW =
  "flex min-h-[3.25rem] w-full items-center gap-2.5 px-3 py-1.5 text-left hover:bg-ar-violet/[.12] min-[1100px]:min-h-[3.875rem] min-[1100px]:gap-3 min-[1100px]:px-4 min-[1100px]:py-2"

/**
 * The day in four steps: Reclama, Juega, Abre, Entrega. Each is ONE control
 * (a link, or for Reclama a button that moves focus to the marquee's claim
 * button). The next actionable step carries aria-current="step" and the glow.
 */
export function StepTracker() {
  const t = useTranslations("arcade")
  const tRoot = useTranslations()
  const uuid = useArcadeUuid()
  const streak = useArcadeStreak()
  const banner = useRewardsBanner()
  const inventory = useArcadeInventory()
  const lootConfig = useLootboxConfig()

  const signedIn = Boolean(uuid)
  if (signedIn && (streak.isLoading || inventory.isLoading)) {
    return <Skeleton className="h-[6.5rem] rounded-xl sm:h-[3.25rem] min-[1100px]:h-[3.875rem]" />
  }

  const boxes = resolveBoxes(lootConfig.data)
  const boxesOwned = totalBoxesOwned(ownedBoxes(inventory.data, boxes))
  const deliverable = collectionItems(inventory.data, boxes).reduce((sum, i) => sum + remaining(i), 0)
  const canClaim = signedIn && Boolean(streak.data) && !streak.data?.claimedToday
  const { steps, current } = deriveSteps({ signedIn, canClaim, boxesOwned, deliverable })

  const rewards = banner.data?.rewards ?? []
  const currentDay = streak.data?.currentDay ?? 0
  const nameOf = (day: number) => {
    const r = rewards.find((x) => x.day === day)
    return r ? rewardView(r, t, tRoot, 16).label : null
  }

  const body: Record<StepId, string> = {
    claim: !signedIn
      ? t("tracker.claim.signedOut")
      : canClaim
        ? t("tracker.claim.pending", { name: nameOf(currentDay) ?? "" })
        : nameOf(currentDay + 1)
          ? t("tracker.claim.done", { name: nameOf(currentDay + 1) ?? "" })
          : t("common.claimed"),
    play: t("tracker.play.hint"),
    open: !signedIn
      ? t("tracker.open.signedOut")
      : boxesOwned > 0
        ? t("tracker.open.count", { count: boxesOwned })
        : t("tracker.open.none"),
    deliver: !signedIn
      ? t("tracker.deliver.signedOut")
      : deliverable > 0
        ? t("tracker.deliver.count", { count: deliverable })
        : t("tracker.deliver.none"),
  }

  // The accessible extra: what pressing the row does, where the title alone is vague.
  const cta: Record<StepId, string> = {
    claim: !signedIn ? t("tracker.claim.ctaSignIn") : canClaim ? "" : t("tracker.claim.cta"),
    play: t("tracker.play.cta"),
    open: boxesOwned > 0 ? t("tracker.open.cta") : t("tracker.open.ctaNone"),
    deliver: t("tracker.deliver.cta"),
  }

  const focusClaim = () => document.getElementById(CLAIM_BUTTON_ID)?.focus()

  return (
    <ol
      aria-label={t("tracker.ariaLabel")}
      className="grid grid-cols-2 overflow-hidden rounded-xl border border-ar-violet/25 bg-[rgb(12_6_38/.8)] sm:grid-cols-4"
    >
      {STEP_ORDER.map((id, i) => {
        const step = steps.find((s) => s.id === id)!
        const isCurrent = current === id
        const inner: ReactNode = (
          <>
            {step.done ? (
              <span className="inline-flex w-[1.375rem] shrink-0 text-ar-lime">
                <Icon.Check s={20} />
                <span className="sr-only">{t("common.done")}</span>
              </span>
            ) : (
              <span
                aria-hidden
                className={cn(
                  "w-[1.375rem] shrink-0 font-ar-display text-[0.6875rem]",
                  isCurrent ? "text-ar-cyan" : "text-ar-violet-2",
                )}
              >
                {i + 1}
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col leading-snug">
              <b className="text-sm font-bold text-ar-ink min-[1100px]:text-[0.9375rem]">{t(`tracker.${id}.title`)}</b>
              <span className="truncate text-[0.75rem] text-ar-ink-muted min-[1100px]:text-[0.8125rem]">{body[id]}</span>
              {cta[id] && <span className="sr-only">{cta[id]}</span>}
            </span>
            <Icon.Chevron s={16} className={cn("shrink-0", isCurrent ? "text-ar-cyan" : "text-ar-violet-2")} />
          </>
        )
        const cls = cn(ROW, isCurrent && "bg-ar-cyan/[.07] shadow-[inset_0_-2px_0_rgb(var(--ar-cyan))]")
        const aria = isCurrent ? ("step" as const) : undefined

        let control: ReactNode
        if (id === "claim" && canClaim) {
          control = (
            <button type="button" onClick={focusClaim} aria-current={aria} className={cls}>
              {inner}
            </button>
          )
        } else {
          const href =
            id === "claim"
              ? signedIn
                ? "/smartrotom/arcade/racha"
                : SIGN_IN_HREF
              : id === "play"
                ? "#hall"
                : id === "open"
                  ? "/smartrotom/arcade/loot"
                  : "/smartrotom/arcade/coleccion"
          control = (
            <Link href={href} aria-current={aria} className={cls}>
              {inner}
            </Link>
          )
        }

        return (
          <li
            key={id}
            className={cn(
              "flex border-ar-violet/25",
              i % 2 === 0 && "border-r sm:border-r",
              i % 2 === 1 && "sm:border-r",
              i < 2 && "border-b sm:border-b-0",
              i === 3 && "sm:border-r-0",
            )}
          >
            {control}
          </li>
        )
      })}
    </ol>
  )
}
