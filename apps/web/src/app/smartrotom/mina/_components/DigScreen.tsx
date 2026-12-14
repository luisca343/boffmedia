"use client"

import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { useOrientation } from "../_hooks/useOrientation"
import { useRound } from "../_hooks/useRound"
import { Meter } from "./Meter"
import { ItemIcon } from "./ItemIcon"
import { Pop } from "./Pop"
import { ResultsCard } from "./ResultsCard"
import { RotatePrompt } from "./RotatePrompt"
import { ToolRail } from "./ToolRail"
import { Tray } from "./Tray"
import { Wall } from "./Wall"

const CLAIM = "/smartrotom/mina/reclamar"

/** The whole dig screen. Mount it alone on mina/jugar: it needs no props. */
export function DigScreen() {
  const t = useTranslations("mina")
  const router = useRouter()
  const rootRef = useRef<HTMLDivElement>(null)
  const { portraitPhone } = useOrientation(rootRef)
  const round = useRound({ portraitPhone })
  const { state, rewards } = round

  const [quitOpen, setQuitOpen] = useState(false)
  const [leaveTo, setLeaveTo] = useState<"menu" | "claim" | null>(null)

  const playing = state.phase === "play"
  const ended = state.phase === "end"
  const found = state.items.filter((it) => it.found)
  const score = found.reduce((sum, it) => sum + it.value, 0)
  const showVeil = state.phase === "idle" || state.phase === "starting"

  // Keys go to this container: focus it on mount, and again when the round ends (Terminar disables).
  useEffect(() => {
    rootRef.current?.focus()
  }, [])
  useEffect(() => {
    if (ended) rootRef.current?.focus()
  }, [ended])
  useEffect(() => {
    if (!playing) setQuitOpen(false)
  }, [playing])

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const el = e.target as HTMLElement
    if (el.closest("input, textarea, select, [contenteditable='true']")) return
    if (e.key === "Escape") {
      setQuitOpen(false)
      setLeaveTo(null)
    } else if (playing && e.key === "1") round.setTool("pick")
    else if (playing && e.key === "2") round.setTool("hammer")
  }

  const leave = (to: "menu" | "claim") => {
    if (round.unsaved) setLeaveTo(to)
    else go(to)
  }
  const go = (to: "menu" | "claim") => {
    if (to === "menu") round.goMenu()
    else router.push(CLAIM)
  }

  const quitPopText = found.length > 0 ? t("dig.quitPop.withFinds", { count: found.length }) : t("dig.quitPop.none")

  return (
    <div ref={rootRef} className="mn-digscreen" tabIndex={-1} onKeyDown={onKeyDown} style={{ outline: "none" }}>
      <div className={`mn-dig${ended ? " ended" : ""}`}>
        <div className="mn-top">
          <div className="mn-quit">
            <button type="button" className="mn-btn" disabled={!playing} onClick={() => setQuitOpen((o) => !o)}>
              {t("dig.quit")}
            </button>
            {quitOpen && playing && (
              <Pop
                title={t("dig.quitPop.title")}
                text={quitPopText}
                primaryLabel={t("dig.quitPop.confirm")}
                secondaryLabel={t("dig.quitPop.cancel")}
                onPrimary={() => {
                  setQuitOpen(false)
                  round.quit()
                }}
                onSecondary={() => setQuitOpen(false)}
                onClose={() => setQuitOpen(false)}
              />
            )}
          </div>
          <Meter value={state.meter} />
        </div>

        <Tray
          items={state.items}
          rewards={rewards}
          score={score}
          renderIcon={(r) => <ItemIcon itemId={r.itemId} name={r.name} alt="" />}
        />

        <div className="mn-stage">
          <Wall
            state={state}
            rewards={rewards}
            toast={round.toast}
            onStrike={round.strike}
            renderItem={(r, shadow) => <ItemIcon itemId={r.itemId} name={r.name} shadow={shadow} alt="" />}
          >
            {showVeil && (
              <div className="mn-starting" role="status">
                <span className="mn-dots" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                {t("play.starting")}
              </div>
            )}
          </Wall>
        </div>

        {ended ? (
          <ResultsCard
            state={state}
            rewards={rewards}
            startBlock={round.startBlock}
            remainingMs={round.remainingMs}
            canPlayAgain={round.canPlayAgain}
            onRetrySave={round.retrySave}
            onAgain={() => round.again()}
            onClaim={() => leave("claim")}
            onMenu={() => leave("menu")}
            leavePop={
              leaveTo ? (
                <Pop
                  title={t("leave.title")}
                  text={t("leave.text", { count: found.length })}
                  primaryLabel={t("leave.retry")}
                  secondaryLabel={t("leave.leave")}
                  onPrimary={() => {
                    setLeaveTo(null)
                    round.retrySave()
                  }}
                  onSecondary={() => {
                    const to = leaveTo
                    setLeaveTo(null)
                    go(to)
                  }}
                  onClose={() => setLeaveTo(null)}
                />
              ) : null
            }
          />
        ) : (
          <ToolRail tool={state.tool} onTool={round.setTool} />
        )}
      </div>
      <RotatePrompt onBack={round.goMenu} />
    </div>
  )
}
