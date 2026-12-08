"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"
import { Button, Icon, Tag } from "../../_components/ui"
import { CabinetFrame, CabinetRules } from "../../_components/CabinetFrame"
import { useVoltorbGame } from "../_hooks/useVoltorbGame"
import GameGrid from "./GameGrid"
import Scoreboard from "./Scoreboard"
import Messages from "./Messages"
import MemoPanel from "./MemoPanel"
import ScorePopup from "./ScorePopup"
import ConfirmationDialog from "./ConfirmationDialog"
import { RulesModal } from "./RulesModal"

const HOY = "/smartrotom/arcade"

export default function VoltorbFlipGame() {
  const t = useTranslations("arcade")
  const game = useVoltorbGame()
  const { run } = game
  const [lastScoreIncrease, setLastScoreIncrease] = useState(0)
  const [showConfirmQuit, setShowConfirmQuit] = useState(false)
  const [showConfirmNew, setShowConfirmNew] = useState(false)
  const [showConfirmStop, setShowConfirmStop] = useState(false)
  const [showRulesModal, setShowRulesModal] = useState(false)
  const [announcement, setAnnouncement] = useState("")

  function handleCellClick(row: number, col: number) {
    const outcome = game.flip(row, col)
    if (outcome.kind === "voltorb") {
      setAnnouncement(
        `${t("voltorb.gameOver")}. ${t("voltorb.gameOverText", { count: outcome.lostCoins })} ${t("voltorb.gameOverBanked", { count: run.banked })}`,
      )
    } else if (outcome.kind === "safe") {
      setLastScoreIncrease(outcome.increase)
      setAnnouncement(
        outcome.cleared
          ? `${t("voltorb.levelComplete")} ${t("voltorb.levelCompleteText")}`
          : t("voltorb.announce.flip", { value: outcome.value, score: outcome.round, count: outcome.flips }),
      )
    }
  }

  // What leaving takes with it: the bank, plus the round in hand while it is
  // still being played. A cleared round is already in the bank.
  const carried = run.status === "playing" ? run.banked + run.round : run.banked

  function handleNewGame() {
    if (run.status === "lost") game.dispatch({ type: "newGame" })
    else setShowConfirmNew(true)
  }

  function handlePrimary() {
    if (run.status === "lost") game.dispatch({ type: "restartAfterLoss" })
    else if (run.status === "cleared") game.dispatch({ type: "nextLevel" })
    else setShowConfirmStop(true)
  }

  // The primary control changes job with the run: bank what you have, take the
  // next board, or start over after a Voltorb.
  const action =
    run.status === "lost"
      ? { label: t("voltorb.playAgain"), variant: "cyan" as const, icon: <Icon.Reset s={14} /> }
      : run.status === "cleared"
        ? { label: t("voltorb.nextLevel"), variant: "cyan" as const, icon: <Icon.Chevron s={14} /> }
        : { label: t("voltorb.cashOut"), variant: "amber" as const, icon: <Icon.Coin s={16} /> }

  const tag =
    run.status === "lost"
      ? { label: t("cabinet.tag.lost"), tone: "magenta" as const }
      : run.status === "cleared"
        ? { label: t("cabinet.tag.cleared"), tone: "lime" as const }
        : { label: t("cabinet.tag.playing"), tone: "neutral" as const }

  return (
    <>
      {/* Always mounted so the first announcement is not lost. */}
      <p role="status" aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </p>

      <CabinetFrame
        title={t("cabinet.titles.voltorb")}
        accent="magenta"
        onHelp={() => setShowRulesModal(true)}
        onReset={handleNewGame}
        status={{
          tag,
          body: (
            <>
              <Scoreboard round={run.round} banked={run.banked} level={run.level} />
              <div className="flex flex-wrap gap-2">
                <Tag variant="cyan">{t("voltorb.cardsFlipped", { count: run.flips })}</Tag>
                <Tag variant="magenta">⚡ {t("voltorb.bombCount", { count: game.voltorbCount })}</Tag>
              </div>
            </>
          ),
        }}
        rules={<CabinetRules items={t.raw("cabinet.rulesShort.voltorb") as string[]} />}
        controls={
          <>
            <Button variant={action.variant} size="md" icon={action.icon} onClick={handlePrimary}>
              {action.label}
            </Button>
            <MemoPanel
              memoMode={game.memoMode}
              selectedMark={game.selectedMark}
              onToggleMemoMode={game.toggleMemoMode}
              onSelectMark={game.selectMark}
            />
            {run.status === "playing" ? (
              <Button variant="neutral" size="md" icon={<Icon.X s={12} />} onClick={() => setShowConfirmQuit(true)}>
                {t("voltorb.quitGame")}
              </Button>
            ) : (
              <Button variant="neutral" size="md" icon={<Icon.X s={12} />} href={HOY}>
                {t("voltorb.quitGame")}
              </Button>
            )}
          </>
        }
      >
        {/* The board follows the window height, so at the 854x432 in-game size it
            is the first thing on screen instead of a header and a scroll. */}
        <div className="mx-auto w-full max-w-[max(20rem,calc(100svh-10rem))]">
          <GameGrid
            grid={game.grid}
            rowInfo={game.rowInfo}
            colInfo={game.colInfo}
            onCellClick={handleCellClick}
            level={run.level}
            roundScore={run.round}
          />
        </div>

        <div className="mt-3 flex items-center justify-center">
          <Messages
            gameOver={run.status === "lost"}
            gameWon={run.status === "cleared"}
            showLevelComplete={run.status === "cleared"}
            onNextLevel={() => game.dispatch({ type: "nextLevel" })}
            onQuit={() => setShowConfirmQuit(true)}
            lostCoins={run.lostCoins}
            banked={run.banked}
          />
        </div>
      </CabinetFrame>

      <ConfirmationDialog
        isOpen={showConfirmQuit}
        onClose={() => setShowConfirmQuit(false)}
        onConfirm={() => setShowConfirmQuit(false)}
        confirmHref={HOY}
        titleKey="voltorb.quitConfirm"
        descriptionKey="voltorb.quitDescription"
        descriptionValues={{ count: carried }}
        confirmKey="voltorb.quit"
        cancelKey="voltorb.keep"
        variant="quit"
      />

      <ConfirmationDialog
        isOpen={showConfirmNew}
        onClose={() => setShowConfirmNew(false)}
        onConfirm={() => {
          game.dispatch({ type: "newGame" })
          setShowConfirmNew(false)
        }}
        titleKey="voltorb.newGameConfirm"
        descriptionKey="voltorb.newGameDescription"
        confirmKey="voltorb.new"
        cancelKey="voltorb.keep"
        variant="new"
      />

      <ConfirmationDialog
        isOpen={showConfirmStop}
        onClose={() => setShowConfirmStop(false)}
        onConfirm={() => {
          game.dispatch({ type: "cashOut" })
          setShowConfirmStop(false)
        }}
        titleKey="voltorb.cashOutConfirm"
        descriptionKey="voltorb.cashOutDescription"
        descriptionValues={{ count: run.round }}
        confirmKey="voltorb.cashOut"
        cancelKey="voltorb.keep"
        variant="new"
      />

      <RulesModal isOpen={showRulesModal} onClose={() => setShowRulesModal(false)} />

      <ScorePopup scoreIncrease={lastScoreIncrease} />
    </>
  )
}
