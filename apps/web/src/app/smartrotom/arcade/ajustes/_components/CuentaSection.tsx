"use client"

import { useEffect, useState } from "react"
import { signOut } from "next-auth/react"
import { useTranslations } from "next-intl"
import { useGuardedSubmit } from "@/components/smartrotom/behavior/useGuardedSubmit"
import { useIsMinecraft } from "@/components/smartrotom/behavior/useIsMinecraft"
import { useArcadeStreak, useArcadeUuid } from "../../_hooks/queries"
import { useCountdown } from "../../_hooks/useCountdown"
import { Button, Icon, Panel, Skeleton } from "../../_components/ui"
import { AccountCard } from "./AccountCard"

export function CuentaSection() {
  const t = useTranslations("arcade")
  const uuid = useArcadeUuid()
  const streak = useArcadeStreak()
  const inGame = useIsMinecraft()
  const resetIn = useCountdown(streak.data?.nextResetTime)
  const [copied, setCopied] = useState(false)
  const { submit: doSignOut, isPending: signingOut } = useGuardedSubmit(() => signOut({ callbackUrl: "/" }))

  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2000)
    return () => clearTimeout(id)
  }, [copied])

  const copyUuid = async () => {
    if (!uuid) return
    try {
      await navigator.clipboard.writeText(uuid)
      setCopied(true)
    } catch {
      // MCEF and any non-secure context deny the clipboard; failing quietly is
      // better than an error toast over a uuid the player can still select.
    }
  }

  const banner = streak.data?.currentBanner

  if (!uuid) {
    return (
      <Panel tone="void" className="arw-1100:col-span-2">
        <h2 className="mb-1.5 font-ar-display text-[18px] font-normal text-ar-acc">{t("ajustes.cuenta.title")}</h2>
        <p className="font-ar text-[15px] text-ar-dim">{t("ajustes.cuenta.signedOut")}</p>
      </Panel>
    )
  }

  return (
    <Panel tone="void" className="arw-1100:col-span-2">
      <div className="mb-3.5 flex flex-wrap items-baseline gap-x-4">
        <h2 className="font-ar-display text-[18px] font-normal text-ar-acc">{t("ajustes.cuenta.title")}</h2>
        <p className="font-ar text-[14px] text-ar-dim">
          {resetIn ? t("ajustes.cuenta.connectedReset", { time: resetIn }) : t("ajustes.cuenta.connected")}
        </p>
      </div>

      <div className="grid gap-3.5 arw-1100:grid-cols-3">
        <AccountCard kicker={t("ajustes.cuenta.uuid")}>
          <div className="break-all font-ar-mono text-[14px] text-ar-ink">{uuid}</div>
          <Button
            variant="neutral"
            size="sm"
            className="mt-2.5"
            onClick={copyUuid}
            icon={copied ? <Icon.Check s={14} /> : undefined}
          >
            {copied ? t("ajustes.cuenta.copied") : t("ajustes.cuenta.copy")}
          </Button>
        </AccountCard>

        <AccountCard kicker={t("ajustes.cuenta.bannerActive")}>
          {streak.isLoading ? (
            <Skeleton className="h-5 w-40 rounded-md" />
          ) : (
            <div className="font-ar text-[15px] font-bold text-ar-ink">{banner ?? "-"}</div>
          )}
          <div className="mt-3 font-ar text-[13px] font-bold text-ar-dim">{t("ajustes.cuenta.delivery")}</div>
          <p className="font-ar text-[14px] text-ar-ink">
            {inGame ? t("ajustes.cuenta.inGame") : t("ajustes.cuenta.outGame")}
          </p>
        </AccountCard>

        <AccountCard kicker={t("ajustes.cuenta.session")}>
          <div className="font-ar text-[15px] font-bold text-ar-ink">{t("ajustes.cuenta.connected")}</div>
          <Button
            variant="bad"
            size="sm"
            className="mt-2.5"
            icon={<Icon.X s={14} />}
            onClick={() => void doSignOut()}
            loading={signingOut}
          >
            {t("ajustes.cuenta.signOut")}
          </Button>
        </AccountCard>
      </div>
    </Panel>
  )
}
