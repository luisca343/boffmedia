"use client"

import type { ReactNode } from "react"
import { useTranslations } from "next-intl"
import type { RecogerOutcome } from "../_hooks/useRecoger"
import { BkIcon, type BkIconName } from "./BkIcon"
import { BTN_PRI, LG } from "./classes"

export interface RecogidaActionsProps {
  inGame: boolean
  /** The jar can deliver skins: null while the game has not answered. */
  jar: boolean | null
  outcome: RecogerOutcome
  delivering: boolean
}

type Tone = "plain" | "bad" | "ok"

const TONE: Record<Tone, string> = {
  plain: "border-bk-ink",
  bad: "border-bk-redink text-bk-redink",
  ok: "border-bk-ok text-bk-ok",
}

function Msg({ tone, icon, role, children }: { tone: Tone; icon: BkIconName; role?: "alert" | "status"; children: ReactNode }) {
  return (
    <div role={role} className={`flex items-start gap-2 border-2 px-2.5 py-2 text-[13px] font-semibold ${TONE[tone]}`}>
      <BkIcon name={icon} />
      <span>{children}</span>
    </div>
  )
}

/**
 * Why «Recoger todo» is off, or how the last pickup went, above the list: in the browser it explains
 * where to collect (no toast, no wall, RF-34); in game with an old jar it says to update the mod and
 * nothing is ever sent (RF-35); a failure keeps the list and offers «Volver a intentar» (RF-36).
 */
export function RecogidaMessages({ inGame, jar, outcome }: Omit<RecogidaActionsProps, "delivering">) {
  const t = useTranslations("bidkea")
  return (
    <>
      {!inGame ? (
        <Msg tone="plain" icon="warn">
          {t("errors.inGameOnly")}
        </Msg>
      ) : jar === false ? (
        <Msg tone="plain" icon="warn">
          {t("errors.oldJar")}
        </Msg>
      ) : null}
      {outcome === "failed" ? (
        <Msg tone="bad" icon="warn" role="alert">
          {t("errors.deliveryFailed")}
        </Msg>
      ) : null}
      {outcome === "locked" ? (
        <Msg tone="plain" icon="clock" role="status">
          {t("errors.deliveryLocked")}
        </Msg>
      ) : null}
      {outcome === "done" ? (
        <Msg tone="ok" icon="check" role="status">
          {t("recogida.done")}
        </Msg>
      ) : null}
    </>
  )
}

/** «Recoger todo»: only in game, with a jar that can deliver skins, and never twice at once (RF-33). */
export function RecogerButton({ inGame, jar, outcome, delivering, onCollect }: RecogidaActionsProps & { onCollect: () => void }) {
  const t = useTranslations("bidkea.recogida")
  return (
    <button type="button" className={`${BTN_PRI} ${LG}`} onClick={onCollect} disabled={!inGame || jar !== true || delivering} aria-busy={delivering || undefined}>
      {delivering ? (
        <>
          <span aria-hidden="true" className="h-4 w-4 animate-bk-rot rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none" />
          {t("delivering")}
        </>
      ) : outcome === "failed" || outcome === "locked" ? (
        t("retry")
      ) : (
        t("collect")
      )}
    </button>
  )
}
