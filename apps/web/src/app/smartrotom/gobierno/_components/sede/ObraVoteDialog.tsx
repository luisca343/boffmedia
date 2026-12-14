"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { ApiError } from "@/services/http/core"
import { userMessageFrom } from "@/services/boffAPI"
import { useVoteObra } from "../../_hooks/queries"
import { useGobMe } from "../../_hooks/useGobMe"
import type { Obra } from "../../_types"
import { townName } from "../../_utils/format"
import { Dialog, ScoreField } from "../boletin"
import { citizenLock, useLockText, useShell } from "../shell/ShellContext"

/**
 * Rate an obra: design, ambition and fidelity, 0 to 10. One vote per player and obra, replaced when
 * sent again while the window is open. The server refuses a vote on the player's own town (it knows
 * their plots, the web does not): that refusal comes back to the screen, which locks the control
 * with the server's own sentence.
 */
export function ObraVoteDialog({
  obra,
  eventTitle,
  onClose,
  onDone,
  onRefused,
}: {
  obra: Obra
  eventTitle: string
  onClose: () => void
  onDone: (average: number) => void
  onRefused: (why: string) => void
}) {
  const t = useTranslations("boletin.sede.eventos.vote")
  const tl = useTranslations("boletin.locks")
  const lockText = useLockText()
  const shell = useShell()
  const { me } = useGobMe()
  const vote = useVoteObra()
  const [scores, setScores] = useState({ diseno: 5, ambicion: 5, fidelidad: 5 })
  const [blockError, setBlockError] = useState<string | null>(null)
  const lock = citizenLock(me, { state: shell.offline ? tl("offlineVote") : null })

  const submit = async () => {
    setBlockError(null)
    try {
      await vote.mutateAsync({ obraId: obra.id, ...scores })
      onDone(Math.round(((scores.diseno + scores.ambicion + scores.fidelidad) / 3) * 10) / 10)
      onClose()
    } catch (e) {
      const why = userMessageFrom(e, t("failed"))
      if (e instanceof ApiError && e.statusCode === 403) onRefused(why)
      setBlockError(why)
    }
  }

  return (
    <Dialog
      kicker={t("kicker", { title: eventTitle })}
      title={t("title", { name: obra.buildName })}
      intro={t("intro", { town: townName(obra.town) })}
      okLabel={t("ok")}
      okDisabled={lock.off}
      okNote={lockText(lock)}
      busy={vote.isPending}
      blockError={blockError}
      onOk={() => void submit()}
      onClose={onClose}
    >
      <ScoreField label={t("diseno")} value={scores.diseno} onChange={(v) => setScores((s) => ({ ...s, diseno: v }))} />
      <ScoreField label={t("ambicion")} value={scores.ambicion} onChange={(v) => setScores((s) => ({ ...s, ambicion: v }))} />
      <ScoreField label={t("fidelidad")} value={scores.fidelidad} onChange={(v) => setScores((s) => ({ ...s, fidelidad: v }))} />
      <p className="hint">{t("replace")}</p>
    </Dialog>
  )
}
